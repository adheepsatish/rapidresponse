import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, phone, age, skills, equipment } = body;

  if (!name || !phone || !age) {
    return NextResponse.json({ error: "name, phone, and age are required" }, { status: 400 });
  }
  if (parseInt(age) < 18) {
    return NextResponse.json({ error: "Must be 18 or older" }, { status: 400 });
  }

  const db = getDb(); if (!db) return notConfigured();

  // Upsert — allow re-registration to update skills/equipment
  const { data, error } = await db.from("volunteers").upsert({
    name,
    phone,
    age: parseInt(age),
    skills:    skills    ?? [],
    equipment: equipment ?? [],
    availability_status: "offline",
  }, { onConflict: "phone" }).select().single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, volunteer: data });
}
