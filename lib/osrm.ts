import type { RouteData, GeoJSONLineString, RouteStep } from "./types";

// Free, no API key required — public OSRM demo server
const OSRM_BASE = "https://router.project-osrm.org/route/v1/driving";

interface OSRMResponse {
  code: string;
  routes: Array<{
    duration: number;
    distance: number;
    geometry: GeoJSONLineString;
    legs: Array<{
      steps: Array<{
        distance: number;
        duration: number;
        maneuver: { type: string; modifier?: string };
        name: string;
      }>;
    }>;
  }>;
}

export async function getRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<RouteData | null> {
  try {
    const url =
      `${OSRM_BASE}/${fromLng},${fromLat};${toLng},${toLat}` +
      `?overview=full&geometries=geojson&steps=true`;

    const res = await fetch(url, { next: { revalidate: 0 } });
    if (!res.ok) return null;

    const data: OSRMResponse = await res.json();
    if (data.code !== "Ok" || !data.routes.length) return null;

    const route = data.routes[0];
    const steps: RouteStep[] = route.legs[0]?.steps.map((s) => ({
      instruction: formatInstruction(s.maneuver?.type ?? "", s.maneuver?.modifier, s.name),
      distance_m:  s.distance,
      duration_s:  s.duration,
      maneuver:    s.maneuver,
    })) ?? [];

    return {
      duration_s: route.duration,
      distance_m: route.distance,
      geometry:   route.geometry,
      steps,
    };
  } catch {
    return null;
  }
}

function formatInstruction(type: string, modifier?: string, name?: string): string {
  const road = name ? ` onto ${name}` : "";
  switch (type) {
    case "turn":       return `Turn ${modifier ?? ""}${road}`;
    case "depart":     return `Head ${modifier ?? ""}${road}`;
    case "arrive":     return "You have arrived at the destination";
    case "continue":   return `Continue straight${road}`;
    case "merge":      return `Merge ${modifier ?? ""}${road}`;
    case "ramp":       return `Take the ramp ${modifier ?? ""}${road}`;
    case "roundabout": return `Enter roundabout${road}`;
    default:           return name ? `Continue on ${name}` : "Continue";
  }
}

export function formatETA(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m < 1) return "< 1 min";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h ${rem}min` : `${h}h`;
}

export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toFixed(1)} km`;
}
