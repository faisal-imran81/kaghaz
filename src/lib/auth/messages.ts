/**
 * Turns Supabase auth errors into plain sentences that say what to do.
 * Unknown errors get a generic line rather than leaking internals.
 */
export function authErrorMessage(code: string | undefined, fallback: string): string {
  switch (code) {
    case "invalid_credentials":
      return "That email and password don't match an account. Check both and try again.";
    case "email_not_confirmed":
      return "Confirm your email first. The link is in the message we sent you.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Sign in instead.";
    case "weak_password":
      return "Use at least 8 characters with both letters and numbers.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a minute, then try again.";
    case "signup_disabled":
      return "New accounts are closed for now.";
    default:
      return fallback;
  }
}
