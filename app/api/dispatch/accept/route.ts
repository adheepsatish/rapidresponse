import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

// PATCH /api/dispatch/accept
export async function PATCH(req: NextRequest) {
  const { dispatch_id, volunteer_id } = await req.json();
  const db = getDb(); if (!db) return notConfigured();

  const { data: dispatch, error } = await db.from("dispatches")
    .update({ status: "accepted", accepted_at: new Date().toISOString() })
    .eq("id", dispatch_id)
    .eq("volunteer_id", volunteer_id)
    .select("*, emergencies(id, status)")
    .single();

  if (error || !dispatch) return NextResponse.json({ error: "Dispatch not found" }, { status: 404 });

  // Update volunteer status
  await db.from("volunteers").update({ availability_status: "en_route" }).eq("id", volunteer_id);

  // Update emergency status if first acceptance
  const emergency = dispatch.emergencies as { id: string; status: string } | null;
  if (emergency && !["en_route","in_progress"].includes(emergency.status)) {
    await db.from("emergencies").update({ status: "en_route" }).eq("id", emergency.id);
  }

  return NextResponse.json({ success: true, dispatch });
}
