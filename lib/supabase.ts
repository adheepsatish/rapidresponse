import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url  = process.env.NEXT_PUBLIC_SUPABASE_URL  ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isConfigured = Boolean(url && anon);

// Lazy singleton for client-side use
let _client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient {
  if (!_client) {
    if (!url || !anon) throw new Error("Supabase not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local");
    _client = createClient(url, anon, { realtime: { params: { eventsPerSecond: 10 } } });
  }
  return _client;
}

// Lazy proxy — same API as a direct client, instantiated on first use
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getSupabase() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

// Server-side client for API routes.
// Uses the service role key when set, otherwise falls back to anon key —
// safe here because our RLS policies allow all operations for the anon role.
export function createServerClient(): SupabaseClient {
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL not set");
  if (!anon) throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY not set");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? anon;
  return createClient(url, key);
}

