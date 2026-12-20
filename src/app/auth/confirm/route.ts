import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { RESET_LANDING } from "@/lib/auth/reset";
import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

/**
 * The link in a confirmation email lands here. Supabase sends either a
 * token_hash (custom email template) or a one-time code (default template);
 * both are swapped for a session, then the user goes to their documents.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  const supabase = await createClient();
  let failed = true;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    failed = Boolean(error);
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    failed = Boolean(error);
  }

  // A reset link that has run out goes back to asking for a new one.
  const onFailure =
    next === RESET_LANDING ? "/forgot-password?error=link" : "/login?error=link";
  const target = new URL(failed ? onFailure : next, request.url);
  return NextResponse.redirect(target);
}
