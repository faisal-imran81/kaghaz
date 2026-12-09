import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../../src/lib/supabase/database.types";

const PASSWORD = "kaghaz-test-1";

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Browser tests need Supabase. Run `npm run db:start` and fill in .env.local.",
    );
  }
  return createClient<Database>(url, key, { auth: { persistSession: false } });
}

/** A fresh address per test, so runs never collide. */
export function uniqueEmail(name: string) {
  return `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.kaghaz.pk`;
}

/**
 * Creates a confirmed user straight through the API, the same way the app does.
 * Local Supabase skips email confirmation, so the user can sign in at once.
 */
export async function createUser(name: string) {
  const email = uniqueEmail(name);
  const supabase = client();
  const { data, error } = await supabase.auth.signUp({ email, password: PASSWORD });
  if (error || !data.session || !data.user) {
    throw new Error(`Could not create ${email}: ${error?.message}`);
  }
  return { id: data.user.id, email, password: PASSWORD, supabase };
}

/** Adds a document as the given user, going through row level security. */
export async function addDocument(
  user: Awaited<ReturnType<typeof createUser>>,
  title: string,
) {
  const { error } = await user.supabase
    .from("documents")
    .insert({ title, kind: "utility_bill" });
  if (error) throw new Error(`Could not add a document: ${error.message}`);
}
