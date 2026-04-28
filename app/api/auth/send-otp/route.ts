import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

function generateOTP() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function POST(req: NextRequest) {
  const { phone } = await req.json();
  if (!phone || !/^\d{10}$/.test(String(phone))) {
    return NextResponse.json({ error: "Enter a valid 10-digit number" }, { status: 400 });
  }

  const db = getDb();
  if (!db) return notConfigured();

  const code = generateOTP();

  // Invalidate any existing unused OTPs for this number
  await db.from("otp_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("phone", phone)
    .is("used_at", null);

  // Insert new OTP (10-minute expiry)
  const { error } = await db.from("otp_codes").insert({
    phone,
    code,
    expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  });

  if (error) {
    return NextResponse.json({ error: "Failed to generate OTP" }, { status: 500 });
  }

  // In production: send via Twilio / MSG91 / Fast2SMS
  // NEXT_PUBLIC_DEMO_MODE=true returns the code in the response for local testing
  const isDev = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  return NextResponse.json({
    success: true,
    ...(isDev && { demo_otp: code }),
  });
}
