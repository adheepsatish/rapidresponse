import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

// PATCH /api/volunteer/toggle  — toggle availability on/off
export async function PATCH(req: NextRequest) {
  const { volunteer_id, active, lat, lng } = await req.json();

  if (!volunteer_id || active === undefined) {
    return NextResponse.json({ error: "volunteer_id and active required" }, { status: 400 });
  }

  const db = getDb(); if (!db) return notConfigured();

  const updates: Record<string, unknown> = {
    is_location_active:  active,
    availability_status: active ? "available" : "offline",
  };

  if (active && lat !== undefined && lng !== undefined) {
    updates.lat = lat;
    updates.lng = lng;
    updates.location_updated_at = new Date().toISOString();
  }

  if (!active) {
    // Clear location when going offline
    updates.lat = null;
    updates.lng = null;
    updates.location_updated_at = null;
  }

  const { data, error } = await db.from("volunteers").update(updates).eq("id", volunteer_id).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, volunteer: data });
}
