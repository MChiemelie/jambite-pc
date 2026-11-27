/**
 * Formats auth errors into clear, student-friendly messages.
 * Replaces generic/technical backend errors with plain, actionable text.
 * Ported from the mobile app so both clients read the same.
 */
export function formatAuthErrorMessage(
  error: unknown,
  fallbackMessage = "An error occurred during authentication. Please try again.",
): string {
  if (!error) {
    return fallbackMessage;
  }

  const rawMessage =
    typeof error === "string"
      ? error
      : typeof (error as any)?.message === "string"
        ? (error as any).message
        : "";

  const rawType =
    typeof (error as any)?.type === "string" ? (error as any).type : "";
  const rawCode =
    typeof (error as any)?.code === "number" ? (error as any).code : null;

  const combined = `${rawMessage} ${rawType}`.toLowerCase();

  // 1. Google OAuth cancellation / dismissal
  if (
    combined.includes("cancelled") ||
    combined.includes("cancel") ||
    combined.includes("dismiss")
  ) {
    return "Google sign-in was cancelled.";
  }

  // 2. Invalid Token / OTP / Credentials
  if (
    combined.includes("user_invalid_token") ||
    combined.includes("invalid token") ||
    combined.includes("invalid_token") ||
    combined.includes("invalid secret") ||
    combined.includes("invalid credentials") ||
    combined.includes("could not be verified")
  ) {
    return "The verification code entered is incorrect or has expired. Please check your email or request a new code.";
  }

  // 3. Unauthenticated / Missing scope errors
  if (
    combined.includes("missing scope") ||
    combined.includes("missing scopes") ||
    combined.includes("unauthorized") ||
    combined.includes("unauthorized_scope") ||
    rawCode === 401
  ) {
    return "Your sign-in session is invalid or has expired. Please enter your email to receive a fresh verification code.";
  }

  // 4. Rate limiting / Too many attempts
  if (
    combined.includes("rate_limit") ||
    combined.includes("rate limit") ||
    combined.includes("too many requests") ||
    rawCode === 429
  ) {
    return "Too many attempts. Please wait a few moments before trying again.";
  }

  // 5. Network / Offline errors
  if (
    combined.includes("network") ||
    combined.includes("failed to fetch") ||
    combined.includes("connection is required") ||
    combined.includes("offline") ||
    rawCode === 0
  ) {
    return "Please check your internet connection and try again.";
  }

  // 6. User already exists / conflict
  if (
    combined.includes("user_already_exists") ||
    combined.includes("already exists") ||
    rawCode === 409
  ) {
    return 'An account with this email already exists. Switch to "Sign in" to continue.';
  }

  // 7. User not found
  if (combined.includes("user_not_found") || combined.includes("not found")) {
    return 'No account found with this email. Switch to "Sign up" to create an account.';
  }

  // 8. Invalid email
  if (
    combined.includes("invalid email") ||
    combined.includes("param email") ||
    combined.includes("valid email")
  ) {
    return "Please enter a valid email address.";
  }

  // 9. A readable sentence without internal code/technical jargon
  const hasTechnicalJargon =
    /\[|\]|\{|\}|neon|exception|sqlite|jwt|schema|stack|eval|syntax|column|table|select|insert|undefined|null/i.test(
      rawMessage,
    );

  if (rawMessage && !hasTechnicalJargon && rawMessage.length < 120) {
    return rawMessage;
  }

  return fallbackMessage;
}
