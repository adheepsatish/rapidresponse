import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

export async function POST(req: NextRequest) {
  const { phone, code, role } = await req.json();

  if (!phone || !code || !role) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const db = getDb(); if (!db) return notConfigured();

  // Find a valid, unused OTP
  const { data: otpRow } = await db.from("otp_codes")
    .select("*")
    .eq("phone", phone)
    .eq("code", code)
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (!otpRow) {
    return NextResponse.json({ error: "Invalid or expired OTP" }, { status: 401 });
  }

  // Mark OTP as used
  await db.from("otp_codes").update({ used_at: new Date().toISOString() }).eq("id", otpRow.id);

  if (role === "reporter") {
    // Find or create reporter
    let { data: reporter } = await db.from("reporters").select("*").eq("phone", phone).single();
    if (!reporter) {
      const { data: created } = await db.from("reporters").insert({ phone }).select().single();
      reporter = created;
    }
    if (reporter?.is_blacklisted) {
      return NextResponse.json({ error: "This number is blacklisted from reporting." }, { status: 403 });
    }
    return NextResponse.json({ success: true, user: reporter, role: "reporter" });
  }

  if (role === "volunteer") {
    // Volunteer must already exist (registered separately)
    const { data: volunteer } = await db.from("volunteers").select("*").eq("phone", phone).single();
    if (!volunteer) {
      return NextResponse.json({ error: "No volunteer account found. Please register first." }, { status: 404 });
    }
    return NextResponse.json({ success: true, user: volunteer, role: "volunteer" });
  }

  return NextResponse.json({ error: "Invalid role" }, { status: 400 });
}
