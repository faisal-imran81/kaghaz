import { NextResponse, type NextRequest } from "next/server";
import { googleSignInIsOn } from "@/lib/auth/google";
import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";

/**
 * "Continue with Google" lands here and is sent on to Google. It is a plain
 * link, not a form, so it works without JavaScript and the page's
 * form-action rule does not stop the hop to Google. Google sends the person
 * back to /auth/confirm with a one-time code, which only this browser can
 * swap for a session: the code verifier is kept in its cookie.
 */
export async function GET(request: NextRequest) {
  if (!googleSignInIsOn()) return NextResponse.redirect(new URL("/login", request.url));

  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const back = new URL("/auth/confirm", siteConfig.url);
  if (next !== "/documents") back.searchParams.set("next", next);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: back.toString(), skipBrowserRedirect: true },
  });

  if (error || !data.url) {
    return NextResponse.redirect(new URL("/login?error=google", request.url));
  }
  return NextResponse.redirect(data.url);
}
