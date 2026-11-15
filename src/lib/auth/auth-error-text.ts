/**
 * Turns Supabase Auth errors into an actionable message instead of the generic
 * "Something went wrong". The raw provider message is the fallback so unknown
 * codes are never hidden.
 */
export interface SupabaseAuthErrorLike {
  name?: string;
  code?: string;
  message?: string;
  status?: number;
}

export const AUTH_NETWORK_ERROR =
  "Cannot reach the authentication service. Check the network and NEXT_PUBLIC_SUPABASE_URL.";

export function authErrorText(error: SupabaseAuthErrorLike, fallback: string): string {
  const message = error.message ?? "";
  const code = error.code ?? "";

  if (
    error.name === "AuthRetryableFetchError" ||
    error.status === 0 ||
    /failed to fetch|networkerror|load failed/i.test(message)
  ) {
    return AUTH_NETWORK_ERROR;
  }

  switch (code) {
    case "invalid_credentials":
      return "Email or password is incorrect.";
    case "email_not_confirmed":
      return "Please confirm your email address before signing in.";
    case "user_already_exists":
    case "email_exists":
      return "This email is already registered. Try signing in instead.";
    case "weak_password":
      return "Password is too weak. Use at least 6 characters.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a few minutes and try again.";
    case "email_address_invalid":
      return "This email address is not accepted by Supabase.";
    case "signup_disabled":
      return "Sign-ups are disabled for this project.";
    case "email_provider_disabled":
      return "Email sign-in is disabled for this project.";
    case "captcha_failed":
      return "The captcha check failed. Try again.";
    default:
      break;
  }

  if (/rate limit/i.test(message)) return "Too many attempts. Wait a few minutes and try again.";
  if (/already registered|already exists/i.test(message)) {
    return "This email is already registered. Try signing in instead.";
  }
  return message || fallback;
}
