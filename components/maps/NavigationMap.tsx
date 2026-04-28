"use client";

import { useEffect, useRef } from "react";
import type { RouteData, RoadReport } from "@/lib/types";

interface Props {
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  routeData: RouteData | null;
  roadReports?: RoadReport[];
}

export default function NavigationMap({ fromLat, fromLng, toLat, toLng, routeData, roadReports = [] }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<import("leaflet").Map | null>(null);
  const youMarkerRef = useRef<import("leaflet").Marker | null>(null);
  const routeLayerRef= useRef<import("leaflet").Polyline | null>(null);

  // Initialise map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");

      const map = L.map(containerRef.current!, {
        center: [fromLat, fromLng],
        zoom: 14,
        zoomControl: false,
      });

      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
        { attribution: "© OpenStreetMap · CARTO", maxZoom: 19 }).addTo(map);

      // You (volunteer) — blue dot
      const youIcon = L.divIcon({
        html: `<div style="width:20px;height:20px;border-radius:50%;
          background:#007AFF;border:3px solid #fff;
          box-shadow:0 0 12px rgba(0,122,255,0.8);"></div>`,
        iconSize: [20,20], iconAnchor: [10,10], className: "",
      });
      youMarkerRef.current = L.marker([fromLat, fromLng], { icon: youIcon, zIndexOffset: 1000 }).addTo(map);

      // Emergency destination — red pulsing
      const destIcon = L.divIcon({
        html: `<div style="position:relative;width:44px;height:44px;">
          <div style="position:absolute;inset:0;border-radius:50%;background:rgba(255,59,48,0.2);
            animation:pulse 2s ease-in-out infinite;"></div>
          <div style="position:absolute;inset:10px;border-radius:50%;background:#FF3B30;
            border:2px solid #fff;box-shadow:0 0 10px rgba(255,59,48,0.7);
            display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;">📍</div>
        </div>`,
        iconSize: [44,44], iconAnchor: [22,22], className: "",
      });
      L.marker([toLat, toLng], { icon: destIcon }).addTo(map)
        .bindPopup("<b>Emergency Location</b>");

      // Route if available
      if (routeData) {
        const latlngs = routeData.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]);
        routeLayerRef.current = L.polyline(latlngs, {
          color: "#FF6B35", weight: 5, opacity: 0.85,
          dashArray: undefined,
        }).addTo(map);
        map.fitBounds(routeLayerRef.current.getBounds(), { padding: [60, 60] });
      } else {
        map.fitBounds([[fromLat, fromLng],[toLat, toLng]], { padding: [60, 60] });
      }

      // Road hazard markers
      roadReports.forEach((r) => {
        const hazardIcon = L.divIcon({
          html: `<div style="padding:3px 7px;border-radius:8px;background:rgba(255,170,0,0.85);
            border:1px solid #FFAA00;color:#000;font-size:10px;font-weight:bold;white-space:nowrap;">
            ⚠ ${r.report_type}</div>`,
          iconSize: [80,24], iconAnchor: [40,12], className: "",
        });
        L.marker([r.lat, r.lng], { icon: hazardIcon }).addTo(map)
          .bindPopup(r.description ?? r.report_type);
      });

      mapRef.current = map;
    })();

    return () => { mapRef.current?.remove(); mapRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Smoothly update volunteer position
  useEffect(() => {
    youMarkerRef.current?.setLatLng([fromLat, fromLng]);
  }, [fromLat, fromLng]);

  // Update route polyline when data changes
  useEffect(() => {
    if (!mapRef.current || !routeData) return;
    (async () => {
      const L = (await import("leaflet")).default;
      routeLayerRef.current?.remove();
      const latlngs = routeData.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]);
      routeLayerRef.current = L.polyline(latlngs, { color: "#FF6B35", weight: 5, opacity: 0.85 })
        .addTo(mapRef.current!);
    })();
  }, [routeData]);

  return (
    <div className="relative w-full h-full">
      <style>{`
        @keyframes pulse { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.5);opacity:0} }
        .leaflet-container { background: #090910; }
      `}</style>
      <div ref={containerRef} style={{ width:"100%", height:"100%" }} />
    </div>
  );
}
