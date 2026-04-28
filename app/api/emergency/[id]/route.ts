import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { getDb, notConfigured } from "@/lib/apiGuard";

// GET /api/emergency/[id]  — emergency + its dispatches + volunteer info
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb(); if (!db) return notConfigured();

  const { data: emergency, error } = await db.from("emergencies").select("*").eq("id", id).single();
  if (error || !emergency) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Get dispatches with volunteer details
  const { data: dispatches } = await db.from("dispatches")
    .select("*, volunteers(id, name, skills, lat, lng, performance_score)")
    .eq("emergency_id", id)
    .not("status", "eq", "declined");

  return NextResponse.json({ emergency, dispatches: dispatches ?? [] });
}

// PATCH /api/emergency/[id]  — update status, resolve, etc.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body  = await req.json();
  const db    = createServerClient();

  const updates: Record<string, unknown> = {};
  if (body.status)          updates.status          = body.status;
  if (body.resolution_note) updates.resolution_note = body.resolution_note;
  if (body.status === "resolved") updates.resolved_at = new Date().toISOString();

  const { data, error } = await db.from("emergencies").update(updates).eq("id", id).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ emergency: data });
}
