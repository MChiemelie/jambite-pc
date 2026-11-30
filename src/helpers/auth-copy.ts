/**
 * Canonical, student-facing auth copy — ported verbatim from the mobile app.
 *
 * Every auth screen in every client must show exactly the same strings. Keep
 * this file free of logic beyond validation so the UI layer and the service
 * layer can share one source of truth.
 */

// ── Sign-in / sign-up forms ──────────────────────────────────────────────
export const EMAIL_REQUIRED = "Enter a valid email address.";
export const PASSWORD_REQUIRED = "Enter your password.";
export const FULLNAME_REQUIRED = "Enter your full name.";

/** Fallback when an OTP could not be sent from the email/password form. */
export const SEND_CODE_FALLBACK = "We could not send the code. Try again.";
/** Fallback when the inline (sign-in/sign-up) OTP could not be verified. */
export const VERIFY_CODE_FALLBACK = "That code could not be verified.";

// ── Inline OTP step (sign-in / sign-up) ──────────────────────────────────
export const OTP_REQUIRED = "Enter the code from your email.";
export const verifyEmailSubtitle = (email: string): string =>
  `We sent a code to ${email}.`;

// ── Forgot password ──────────────────────────────────────────────────────
export const FORGOT_SEND_FALLBACK = "Could not send the code.";
const FORGOT_OTP_REQUIRED = "Enter the code.";
export const FORGOT_OTP_FALLBACK = "That code is wrong or has expired.";

// ── Reset password ───────────────────────────────────────────────────────
export const PASSWORD_TOO_SHORT = "Use at least 8 characters.";
export const PASSWORDS_MISMATCH = "Passwords do not match.";

// ── Google / sign-out ────────────────────────────────────────────────────
export const GOOGLE_CANCELLED = "Google sign-in was cancelled.";
export const GOOGLE_TIMEOUT = "Google sign-in timed out. Please try again.";
export const GOOGLE_FAILED = "Google or the token exchange failed.";
export const AUTH_SERVER_FAILED = "Better Auth or the server failed.";
export const SIGN_OUT_FAILED = "Sign-out failed";

// ── Validation helpers (return the canonical message or null) ───────────
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function emailError(
  value: string,
  message: string = EMAIL_REQUIRED,
): string | null {
  return isValidEmail(value) ? null : message;
}

export function passwordError(
  value: string,
  message: string = PASSWORD_REQUIRED,
): string | null {
  return value.trim() ? null : message;
}

export function fullNameError(
  value: string,
  message: string = FULLNAME_REQUIRED,
): string | null {
  return value.trim().length >= 2 ? null : message;
}

export function otpError(
  value: string,
  message: string = OTP_REQUIRED,
): string | null {
  return value.trim() ? null : message;
}

export function forgotOtpError(value: string): string | null {
  return value.trim() ? null : FORGOT_OTP_REQUIRED;
}

/** Reset-password validation: length first, then confirmation match. */
export function resetPasswordError(
  password: string,
  confirm: string,
): string | null {
  if (password.length < 8) return PASSWORD_TOO_SHORT;
  if (password !== confirm) return PASSWORDS_MISMATCH;
  return null;
}
