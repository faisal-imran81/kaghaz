import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isCronRequest } from "@/lib/cron";
import { supabaseEnv } from "@/lib/supabase/env";

/**
 * Called once a day by Vercel Cron (vercel.json). A free Supabase project is
 * paused after a week without use, which takes the whole app down, so this
 * asks the database one cheap question. It reads no one's data: as a
 * signed-out visitor, row level security lets it count nothing.
 */
export async function GET(request: NextRequest) {
  if (!isCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return new NextResponse(null, { status: 404 });
  }

  const { url, publishableKey } = supabaseEnv();
  const supabase = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase
    .from("documents")
    .select("id", { count: "exact", head: true });

  // A refusal from the database still means it answered; only no answer at
  // all (paused, unreachable) is a failure worth seeing in the cron log.
  if (error && !error.code) {
    return NextResponse.json({ awake: false }, { status: 503 });
  }
  return NextResponse.json({ awake: true });
}
