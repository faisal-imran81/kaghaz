import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Whether `password` is this account's current password. Signs in on a
 * separate client that keeps nothing, so the person's own session and cookies
 * are untouched. Supabase's own sign-in limits apply, so it cannot be used to
 * guess passwords quickly.
 */
export async function isCurrentPassword(email: string, password: string) {
  const { url, publishableKey } = supabaseEnv();
  const client = createSupabaseClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (data.session) await client.auth.signOut({ scope: "local" });
  return !error && data.user !== null;
}
