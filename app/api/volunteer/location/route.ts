import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

// PATCH /api/volunteer/location  — update GPS position
export async function PATCH(req: NextRequest) {
  const { volunteer_id, lat, lng } = await req.json();

  if (!volunteer_id || lat === undefined || lng === undefined) {
    return NextResponse.json({ error: "volunteer_id, lat, lng required" }, { status: 400 });
  }

  const db = getDb(); if (!db) return notConfigured();

  const { error } = await db.from("volunteers").update({
    lat,
    lng,
    location_updated_at: new Date().toISOString(),
  }).eq("id", volunteer_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
