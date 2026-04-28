// ── Database row types matching supabase/schema.sql ──────────────────────────

export interface Reporter {
  id: string;
  phone: string;
  is_blacklisted: boolean;
  false_report_count: number;
  created_at: string;
}

export interface Volunteer {
  id: string;
  name: string;
  phone: string;
  age: number;
  skills: string[];
  equipment: string[];
  is_location_active: boolean;
  lat: number | null;
  lng: number | null;
  location_updated_at: string | null;
  availability_status: "offline" | "available" | "on_call" | "en_route" | "dispatched";
  performance_score: number;
  total_responses: number;
  profile_photo_url: string | null;
  created_at: string;
}

export interface Emergency {
  id: string;
  reporter_id: string | null;
  emergency_type: EmergencyType;
  severity: Severity;
  description: string | null;
  voice_transcript: string | null;
  lat: number;
  lng: number;
  address: string | null;
  image_urls: string[];
  required_skills: string[];
  required_equipment: string[];
  status: EmergencyStatus;
  people_at_risk: number;
  is_false_report: boolean;
  false_report_votes: number;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface Dispatch {
  id: string;
  emergency_id: string;
  volunteer_id: string;
  match_score: number;
  distance_km: number;
  status: DispatchStatus;
  route_data: RouteData | null;
  notified_at: string;
  accepted_at: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  // Joined fields
  volunteers?: Pick<Volunteer, "id" | "name" | "skills" | "lat" | "lng" | "performance_score">;
}

export interface RoadReport {
  id: string;
  reported_by: string | null;
  report_type: string;
  lat: number;
  lng: number;
  description: string | null;
  is_active: boolean;
  expires_at: string;
  created_at: string;
}

// ── Enums ────────────────────────────────────────────────────────────────────

export type Severity      = "low" | "medium" | "high" | "critical";
export type EmergencyType = "flooding" | "fire" | "medical" | "collapse" | "tree" | "electrical" | "accident" | "gas";
export type EmergencyStatus = "reported" | "verified" | "dispatching" | "en_route" | "in_progress" | "resolved" | "archived" | "no_volunteers_found";
export type DispatchStatus  = "notified" | "accepted" | "declined" | "en_route" | "arrived" | "completed";

// ── Route data shape from OSRM ────────────────────────────────────────────────

export interface RouteData {
  duration_s:  number;
  distance_m:  number;
  geometry:    GeoJSONLineString;
  steps:       RouteStep[];
}

export interface GeoJSONLineString {
  type: "LineString";
  coordinates: [number, number][]; // [lng, lat]
}

export interface RouteStep {
  instruction: string;
  distance_m:  number;
  duration_s:  number;
  maneuver?:   { type: string; modifier?: string };
}

// ── Matching result from find_matching_volunteers() ───────────────────────────

export interface MatchResult {
  volunteer_id:   string;
  volunteer_name: string;
  volunteer_lat:  number;
  volunteer_lng:  number;
  skills:         string[];
  equipment:      string[];
  distance_m:     number;
  match_score:    number;
}

// ── Broadcast payloads ────────────────────────────────────────────────────────

export interface LocationBroadcast {
  volunteer_id: string;
  lat: number;
  lng: number;
  ts: number;
}
