/**
 * Formats auth errors into clear, student-friendly messages.
 *
 * The mapping table is ported verbatim from the mobile app
 * (`helpers/auth-error.ts`) so both clients read the same copy. Account
 * enumeration is never reported: duplicate/missing-account errors are handled
 * in the service layer and never reach this mapper as account-specific text.
 */
import { GOOGLE_CANCELLED } from "./auth-copy";

/**
 * The single, generic message shown for any rejected email/password pair.
 * Never append the raw server reason here — that would leak whether an
 * account exists.
 */
export const SIGN_IN_ERROR = "Incorrect email or password.";

/** Marker used to recognise a sign-in rejection across module instances. */
const SIGN_IN_ERROR_MARKER = "sign_in_credentials";

/**
 * Thrown by the sign-in service when credentials are rejected. The mapper
 * always converts it to SIGN_IN_ERROR, regardless of the underlying message.
 */
export class SignInCredentialsError extends Error {
  readonly authType = SIGN_IN_ERROR_MARKER;

  constructor() {
    super(SIGN_IN_ERROR);
    this.name = "SignInCredentialsError";
  }
}

function isSignInRejection(error: unknown): boolean {
  return (
    error instanceof SignInCredentialsError ||
    (typeof error === "object" &&
      error !== null &&
      (error as any).authType === SIGN_IN_ERROR_MARKER)
  );
}

/** True when a backend response would reveal whether an email is registered. */
function isEnumerationMessage(text: string): boolean {
  return (
    text.includes("user_not_found") ||
    text.includes("user_already_exists") ||
    text.includes("already exists") ||
    text.includes("already registered") ||
    text.includes("no account found")
  );
}

export function formatAuthErrorMessage(
  error: unknown,
  fallbackMessage = "Something went wrong. Try again.",
): string {
  if (!error) {
    return fallbackMessage;
  }

  // Bad credentials are deliberately collapsed before any other mapping.
  if (isSignInRejection(error)) {
    return SIGN_IN_ERROR;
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
    return GOOGLE_CANCELLED;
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
    return "That code is wrong or has expired. Check your email or get a new code.";
  }

  // 3. Unauthenticated / Missing scope errors
  if (
    combined.includes("missing scope") ||
    combined.includes("missing scopes") ||
    combined.includes("unauthorized") ||
    combined.includes("unauthorized_scope") ||
    rawCode === 401
  ) {
    return "Your sign-in has expired. Enter your email to get a new code.";
  }

  // 4. Rate limiting / Too many attempts
  if (
    combined.includes("rate_limit") ||
    combined.includes("rate limit") ||
    combined.includes("too many requests") ||
    rawCode === 429
  ) {
    return "Too many tries. Wait a moment and try again.";
  }

  // 5. Network / Offline errors
  if (
    combined.includes("network") ||
    combined.includes("failed to fetch") ||
    combined.includes("connection is required") ||
    combined.includes("offline") ||
    rawCode === 0
  ) {
    return "Check your internet connection and try again.";
  }

  // 6. Invalid email
  if (
    combined.includes("invalid email") ||
    combined.includes("param email") ||
    combined.includes("valid email")
  ) {
    return "Please enter a valid email address.";
  }

  // 7. A readable sentence without internal code/technical jargon.
  const hasTechnicalJargon =
    /\[|\]|\{|\}|neon|exception|sqlite|jwt|schema|stack|eval|syntax|column|table|select|insert|undefined|null/i.test(
      rawMessage,
    );

  if (
    rawMessage &&
    !hasTechnicalJargon &&
    rawMessage.length < 120 &&
    !isEnumerationMessage(combined)
  ) {
    return rawMessage;
  }

  return fallbackMessage;
}
