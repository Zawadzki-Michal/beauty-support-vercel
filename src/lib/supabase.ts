import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-only client using the service-role key — every DB access in this
// app goes through Route Handlers guarded by the auth login-gate (see
// src/proxy.ts), so RLS isn't relied on for authorization the way a
// client-side Supabase integration would need it to be.
//
// Built lazily (not at module load) so `next build`'s page-data collection
// — which imports route modules without real env vars present — doesn't
// fail before any request is ever handled.
let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
  }
  return client;
}
