import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

// GET /api/volunteer/dispatches?volunteer_id=xxx
// Returns pending dispatches (notified, not yet accepted/declined) + active dispatch
export async function GET(req: NextRequest) {
  const volunteerId = new URL(req.url).searchParams.get("volunteer_id");
  if (!volunteerId) return NextResponse.json({ error: "volunteer_id required" }, { status: 400 });

  const db = getDb();
  if (!db) return notConfigured();

  // Pending = notified but not yet responded to
  const { data: pending } = await db.from("dispatches")
    .select("*, emergencies(id, emergency_type, severity, address, lat, lng, people_at_risk, required_skills)")
    .eq("volunteer_id", volunteerId)
    .eq("status", "notified")
    .order("notified_at", { ascending: false })
    .limit(1);

  // Active = accepted / en_route / arrived
  const { data: active } = await db.from("dispatches")
    .select("*, emergencies(id, emergency_type, severity, address, lat, lng)")
    .eq("volunteer_id", volunteerId)
    .in("status", ["accepted", "en_route", "arrived"])
    .order("accepted_at", { ascending: false })
    .limit(1);

  return NextResponse.json({
    pending: pending ?? [],
    active:  active  ?? [],
  });
}
