import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

export async function PATCH(req: NextRequest) {
  const { dispatch_id, volunteer_id, resolution_note } = await req.json();

  const db = getDb();
  if (!db) return notConfigured();

  const { data, error } = await db.from("dispatches")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", dispatch_id)
    .eq("volunteer_id", volunteer_id)
    .select("emergency_id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await db.from("volunteers")
    .update({ availability_status: "available" })
    .eq("id", volunteer_id);

  if (data?.emergency_id) {
    await db.from("emergencies").update({
      status: "resolved",
      resolution_note: resolution_note ?? "",
      resolved_at: new Date().toISOString(),
    }).eq("id", data.emergency_id);
  }

  return NextResponse.json({ success: true });
}
