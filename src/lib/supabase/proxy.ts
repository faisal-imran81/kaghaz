import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/redirect";
import { readSupabaseEnv } from "./env";

/** Pages that need a signed-in user. */
const PROTECTED = ["/documents", "/timeline", "/tax", "/account"];
/** Pages a signed-in user has no reason to see. */
const AUTH_PAGES = ["/login", "/signup"];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Refreshes the Supabase session on every request and keeps signed-out
 * visitors away from private pages. This is a convenience, not the security
 * boundary: row level security in the database is.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const env = readSupabaseEnv();
  const { pathname, search } = request.nextUrl;

  // Without Supabase the public pages still work; only private ones need it.
  if (!env) {
    if (matches(pathname, PROTECTED)) throw new Error("Supabase is not configured.");
    return response;
  }
  const { url, publishableKey } = env;

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Stops a CDN from caching a response that carries someone's session.
        for (const [key, value] of Object.entries(headers))
          response.headers.set(key, value);
      },
    },
  });

  // Nothing may run between creating the client and this call, or sessions
  // can drop at random. getClaims also refreshes an expired token.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  if (!signedIn && matches(pathname, PROTECTED)) {
    // Remember the full address, query included, to come back to it after.
    return redirectKeepingCookies(request, response, "/login", `${pathname}${search}`);
  }
  if (signedIn && matches(pathname, AUTH_PAGES)) {
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    return redirectKeepingCookies(request, response, next);
  }

  return response;
}

function redirectKeepingCookies(
  request: NextRequest,
  from: NextResponse,
  to: string,
  next?: string,
) {
  const target = new URL(to, request.url);
  if (next) target.searchParams.set("next", next);
  const redirect = NextResponse.redirect(target);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}
