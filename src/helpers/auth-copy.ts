export const EMAIL_REQUIRED = 'Enter a valid email address.';
export const PASSWORD_REQUIRED = 'Enter your password.';
export const FULLNAME_REQUIRED = 'Enter your full name.';
export const SEND_CODE_FALLBACK = 'We could not send the code. Try again.';
export const VERIFY_CODE_FALLBACK = 'That code could not be verified.';
export const OTP_REQUIRED = 'Enter the code from your email.';
export const verifyEmailSubtitle = (email: string): string => `We sent a code to ${email}.`;
export const FORGOT_SEND_FALLBACK = 'Could not send the code.';
const FORGOT_OTP_REQUIRED = 'Enter the code.';
export const FORGOT_OTP_FALLBACK = 'That code is wrong or has expired.';
export const PASSWORD_TOO_SHORT = 'Use at least 8 characters.';
export const PASSWORDS_MISMATCH = 'Passwords do not match.';
export const GOOGLE_CANCELLED = 'Google sign-in was cancelled.';
export const GOOGLE_TIMEOUT = 'Google sign-in timed out. Please try again.';
export const GOOGLE_FAILED = 'Google or the token exchange failed.';
export const AUTH_SERVER_FAILED = 'Better Auth or the server failed.';
export const SIGN_OUT_FAILED = 'Sign-out failed';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}
export function emailError(value: string, message: string = EMAIL_REQUIRED): string | null {
  return isValidEmail(value) ? null : message;
}
export function passwordError(value: string, message: string = PASSWORD_REQUIRED): string | null {
  return value.trim() ? null : message;
}
export function fullNameError(value: string, message: string = FULLNAME_REQUIRED): string | null {
  return value.trim().length >= 2 ? null : message;
}
export function otpError(value: string, message: string = OTP_REQUIRED): string | null {
  return value.trim() ? null : message;
}
export function forgotOtpError(value: string): string | null {
  return value.trim() ? null : FORGOT_OTP_REQUIRED;
}
export function resetPasswordError(password: string, confirm: string): string | null {
  if (password.length < 8) return PASSWORD_TOO_SHORT;
  if (password !== confirm) return PASSWORDS_MISMATCH;
  return null;
}