"use client";

import { useEffect, useRef } from "react";
import type { Emergency } from "@/lib/types";

const SEV_COLOR: Record<string, string> = {
  critical:"#FF3B30", high:"#FF6B35", medium:"#FFAA00", low:"#34C759",
};
const TYPE_EMOJI: Record<string, string> = {
  flooding:"🌊", fire:"🔥", medical:"🏥", collapse:"🏚",
  tree:"🌳", electrical:"⚡", accident:"🚗", gas:"💨",
};

interface Props {
  volunteerLat: number;
  volunteerLng: number;
  emergencies: Emergency[];
  onEmergencyClick?: (e: Emergency) => void;
}

export default function VolunteerDashboardMap({ volunteerLat, volunteerLng, emergencies, onEmergencyClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<import("leaflet").Map | null>(null);
  const youMarkerRef = useRef<import("leaflet").Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");

      const map = L.map(containerRef.current!, {
        center: [volunteerLat, volunteerLng],
        zoom: 14,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
        { attribution: "© OpenStreetMap · CARTO", maxZoom: 19 }).addTo(map);

      // "You" marker — blue dot with accuracy ring
      const youIcon = L.divIcon({
        html: `
          <div style="position:relative;width:44px;height:44px;">
            <div style="position:absolute;inset:0;border-radius:50%;background:rgba(0,122,255,0.12);border:1px solid rgba(0,122,255,0.25);"></div>
            <div style="position:absolute;inset:14px;border-radius:50%;background:#007AFF;border:2.5px solid #fff;box-shadow:0 0 10px rgba(0,122,255,0.8);"></div>
          </div>`,
        iconSize: [44, 44], iconAnchor: [22, 22], className: "",
      });

      youMarkerRef.current = L.marker([volunteerLat, volunteerLng], { icon: youIcon })
        .addTo(map).bindPopup("<b>Your location</b>");

      // Emergency markers
      emergencies.forEach((em) => {
        const color = SEV_COLOR[em.severity] ?? "#FF6B35";
        const emoji = TYPE_EMOJI[em.emergency_type] ?? "🆘";
        const icon = L.divIcon({
          html: `<div style="width:40px;height:40px;border-radius:50%;
            background:${color}20;border:2px solid ${color};
            display:flex;align-items:center;justify-content:center;font-size:18px;
            box-shadow:0 0 8px ${color}50;cursor:pointer;">${emoji}</div>`,
          iconSize: [40,40], iconAnchor: [20,20], className: "",
        });

        L.marker([em.lat, em.lng], { icon }).addTo(map)
          .bindPopup(`<b>${em.emergency_type}</b><br>${em.address}<br><span style="color:${color};font-weight:bold">${em.severity.toUpperCase()}</span>`)
          .on("click", () => onEmergencyClick?.(em));
      });

      mapRef.current = map;
    })();

    return () => { mapRef.current?.remove(); mapRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update "you" marker when position changes
  useEffect(() => {
    if (!mapRef.current || !youMarkerRef.current) return;
    youMarkerRef.current.setLatLng([volunteerLat, volunteerLng]);
  }, [volunteerLat, volunteerLng]);

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden">
      <style>{`.leaflet-container { background: #090910; }`}</style>
      <div ref={containerRef} style={{ width:"100%", height:"100%" }} />
    </div>
  );
}
