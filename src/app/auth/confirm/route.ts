import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { RESET_LANDING } from "@/lib/auth/reset";
import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

/**
 * The link in a confirmation email lands here, and so does the way back from
 * Google. Supabase sends either a token_hash (email templates) or a one-time
 * code (Google, or the default template); both are swapped for a session,
 * then the user goes to their documents.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  // Google sends an error instead of a code when the person said no, or
  // closed its page: that is not an expired link, so say so plainly.
  if (searchParams.get("error") && !code && !tokenHash) {
    return NextResponse.redirect(new URL("/login?error=google", request.url));
  }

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
