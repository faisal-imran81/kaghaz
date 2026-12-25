/**
 * Google sign-in shows only once the Google provider is turned on in Supabase
 * and this is set to "on". Until then the button would lead to an error page.
 * It is read when the site is built, so changing it needs a new deploy.
 */
export function googleSignInIsOn() {
  return process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "on";
}
