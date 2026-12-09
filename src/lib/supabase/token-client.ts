import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Supabase acting as one user, from their access token alone. For work that
 * runs after the response has gone (see `after`), when cookies can no longer
 * be written: this client never refreshes or stores a session, so it cannot
 * rotate the user's refresh token behind their back. Row level security
 * applies exactly as it does for the user.
 */
export function createTokenClient(accessToken: string) {
  const { url, publishableKey } = supabaseEnv();
  return createSupabaseClient<Database>(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
