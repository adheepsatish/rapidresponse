import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { getDb, notConfigured } from "@/lib/apiGuard";
import type { EmergencyType, Severity, MatchResult } from "@/lib/types";

const REQUIRED_TEAM: Record<Severity, number> = {
  low: 1, medium: 2, high: 3, critical: 5,
};

const SKILL_MAP: Record<EmergencyType, string[]> = {
  flooding:   ["water-rescue", "swimming", "cpr"],
  fire:       ["firefighting", "first-aid"],
  medical:    ["first-aid", "cpr", "medical-pro"],
  collapse:   ["search-rescue", "structural", "first-aid"],
  tree:       ["tree-removal"],
  electrical: ["electrical"],
  accident:   ["first-aid", "cpr", "crowd"],
  gas:        ["first-aid"],
};

const EQUIP_MAP: Record<EmergencyType, string[]> = {
  flooding:   ["boat", "water-pump", "wading-boots", "rope-harness"],
  fire:       ["fire-ext"],
  medical:    ["first-aid-kit", "stretcher", "aed"],
  collapse:   ["rope-harness", "flashlights", "power-tools"],
  tree:       ["chainsaw", "rope-harness"],
  electrical: ["power-tools"],
  accident:   ["first-aid-kit"],
  gas:        ["first-aid-kit"],
};

async function runDispatch(db: ReturnType<typeof createServerClient>, emergencyId: string, lat: number, lng: number, type: EmergencyType, severity: Severity) {
  const neededSkills = SKILL_MAP[type] ?? [];
  const neededEquipment = EQUIP_MAP[type] ?? [];
  const needed = REQUIRED_TEAM[severity];

  const radii = [500, 2000, 5000, 10000, 25000];
  let matched: MatchResult[] = [];

  for (const radius of radii) {
    const { data } = await db.rpc("find_matching_volunteers", {
      p_lat: lat, p_lng: lng, p_radius_meters: radius,
      p_needed_skills: neededSkills, p_needed_equipment: neededEquipment,
    });
    matched = (data as MatchResult[]) ?? [];
    if (matched.length >= needed) break;
  }

  if (matched.length === 0) {
    await db.from("emergencies").update({ status: "no_volunteers_found" }).eq("id", emergencyId);
    return { dispatched: 0 };
  }

  await db.from("emergencies").update({ status: "dispatching" }).eq("id", emergencyId);

  const top = matched.slice(0, needed);
  const inserts = top.map((v) => ({
    emergency_id:  emergencyId,
    volunteer_id:  v.volunteer_id,
    match_score:   v.match_score,
    distance_km:   v.distance_m / 1000,
    status:        "notified",
  }));

  await db.from("dispatches").insert(inserts);

  return { dispatched: top.length };
}

// POST /api/emergency  — create a new emergency
export async function POST(req: NextRequest) {
  const body = await req.json();
  const { reporter_id, emergency_type, severity, description, voice_transcript, lat, lng, address, required_skills, required_equipment, people_at_risk } = body;

  if (!lat || !lng) {
    return NextResponse.json({ error: "Location is required" }, { status: 400 });
  }

  const db = getDb(); if (!db) return notConfigured();

  const { data: emergency, error } = await db.from("emergencies").insert({
    reporter_id,
    emergency_type: emergency_type ?? "flooding",
    severity:       severity ?? "medium",
    description,
    voice_transcript: voice_transcript ?? null,
    lat,
    lng,
    address,
    required_skills:    required_skills ?? [],
    required_equipment: required_equipment ?? [],
    people_at_risk:     people_at_risk ?? 0,
    status: "reported",
  }).select().single();

  if (error || !emergency) {
    return NextResponse.json({ error: "Failed to create emergency" }, { status: 500 });
  }

  // Run dispatch asynchronously (don't await in response)
  runDispatch(db, emergency.id, lat, lng, emergency_type ?? "flooding", severity ?? "medium").catch(console.error);

  return NextResponse.json({ success: true, emergency });
}

// GET /api/emergency?status=active  — list active emergencies
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  const db = getDb(); if (!db) return notConfigured();
  let query = db.from("emergencies").select("*").order("created_at", { ascending: false });

  if (status === "active") {
    query = query.not("status", "in", '("resolved","archived","no_volunteers_found")');
  }

  const { data, error } = await query.limit(50);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ emergencies: data ?? [] });
}
