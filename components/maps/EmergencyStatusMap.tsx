"use client";

import { useEffect, useRef, useState } from "react";
import type { Emergency, Dispatch } from "@/lib/types";

const SEV_COLOR: Record<string, string> = {
  critical: "#FF3B30", high: "#FF6B35", medium: "#FFAA00", low: "#34C759",
};
const TYPE_EMOJI: Record<string, string> = {
  flooding:"🌊", fire:"🔥", medical:"🏥", collapse:"🏚",
  tree:"🌳", electrical:"⚡", accident:"🚗", gas:"💨",
};

interface Props {
  emergency: Emergency;
  dispatches: Dispatch[];
}

export default function EmergencyStatusMap({ emergency, dispatches }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<import("leaflet").Map | null>(null);
  const markersRef   = useRef<Map<string, import("leaflet").Marker>>(new Map());
  const [ready, setReady] = useState(false);

  // Initialise map (client-side only)
  useEffect(() => {
    if (!containerRef.current) return;

    // Guard against React Strict Mode double-invoke: capture mounted flag in closure
    let mounted = true;

    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");

      // Bail if cleanup already ran (Strict Mode second mount handles this)
      if (!mounted || !containerRef.current) return;
      if (mapRef.current) return;

      // Safety: clear stale Leaflet container state if present
      const container = containerRef.current;
      if ((container as unknown as Record<string, unknown>)["_leaflet_id"]) return;

      const map = L.map(container, {
        center: [emergency.lat, emergency.lng],
        zoom: 15,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
        { attribution: '© OpenStreetMap · CARTO', maxZoom: 19 }
      ).addTo(map);

      // Emergency marker (pulsing)
      const color = SEV_COLOR[emergency.severity] ?? "#FF6B35";
      const emoji = TYPE_EMOJI[emergency.emergency_type] ?? "🆘";
      const emergencyIcon = L.divIcon({
        html: `
          <div style="position:relative;width:48px;height:48px;">
            <div style="position:absolute;inset:0;border-radius:50%;background:${color}22;
              animation:pulse-ring 2s ease-in-out infinite;transform-origin:center;"></div>
            <div style="position:absolute;inset:4px;border-radius:50%;background:${color}18;
              animation:pulse-ring 2s ease-in-out 0.6s infinite;transform-origin:center;"></div>
            <div style="position:absolute;inset:8px;border-radius:50%;background:${color}25;
              border:2px solid ${color};display:flex;align-items:center;justify-content:center;
              font-size:18px;box-shadow:0 0 12px ${color}60;">
              ${emoji}
            </div>
          </div>`,
        iconSize: [48, 48],
        iconAnchor: [24, 24],
        className: "",
      });

      L.marker([emergency.lat, emergency.lng], { icon: emergencyIcon })
        .addTo(map)
        .bindPopup(`<b>${emergency.emergency_type}</b><br>${emergency.address ?? ""}<br><b>${emergency.severity.toUpperCase()}</b>`);

      mapRef.current = map;
      setReady(true);
    })();

    return () => {
      mounted = false;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update volunteer markers when dispatches change
  useEffect(() => {
    if (!mapRef.current || !ready) return;

    (async () => {
      const L = (await import("leaflet")).default;
      const map = mapRef.current!;

      dispatches.forEach((d) => {
        const vol = d.volunteers;
        if (!vol?.lat || !vol?.lng) return;

        const statusColor =
          d.status === "arrived"  ? "#34C759" :
          d.status === "en_route" ? "#007AFF" :
          d.status === "accepted" ? "#34C759" : "#8E8EA0";

        const initial = (vol.name ?? "?").charAt(0).toUpperCase();
        const icon = L.divIcon({
          html: `<div style="width:36px;height:36px;border-radius:50%;
            background:${statusColor}25;border:2px solid ${statusColor};
            display:flex;align-items:center;justify-content:center;
            color:${statusColor};font-weight:bold;font-size:13px;
            box-shadow:0 0 8px ${statusColor}50;">${initial}</div>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          className: "",
        });

        if (markersRef.current.has(d.volunteer_id)) {
          markersRef.current.get(d.volunteer_id)!.setLatLng([vol.lat!, vol.lng!]);
        } else {
          const marker = L.marker([vol.lat!, vol.lng!], { icon })
            .addTo(map)
            .bindPopup(`<b>${vol.name}</b><br>${d.status.replace("_"," ")}<br>${d.distance_km?.toFixed(1)}km`);
          markersRef.current.set(d.volunteer_id, marker);
        }
      });
    })();
  }, [dispatches, ready]);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden">
      {/* Leaflet CSS keyframes for pulse */}
      <style>{`
        @keyframes pulse-ring {
          0%  { transform: scale(0.9); opacity: 0.9; }
          100%{ transform: scale(2.5); opacity: 0;   }
        }
        .leaflet-container { background: #090910; }
      `}</style>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
