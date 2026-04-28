import { NextResponse } from "next/server";
import { isConfigured, createServerClient } from "./supabase";

/** Returns a server client or a 503 response if Supabase isn't configured. */
export function getDb(): ReturnType<typeof createServerClient> | null {
  if (!isConfigured) return null;
  try { return createServerClient(); } catch { return null; }
}

export const notConfigured = () =>
  NextResponse.json(
    { error: "Backend not configured. Copy .env.local.example → .env.local and add your Supabase credentials, then restart the server." },
    { status: 503 }
  );
