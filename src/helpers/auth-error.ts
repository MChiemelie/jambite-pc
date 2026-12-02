import { GOOGLE_CANCELLED } from './auth-copy';
export const SIGN_IN_ERROR = 'Incorrect email or password.';
const SIGN_IN_ERROR_MARKER = 'sign_in_credentials';
export class SignInCredentialsError extends Error {
  readonly authType = SIGN_IN_ERROR_MARKER;
  constructor() {
    super(SIGN_IN_ERROR);
    this.name = 'SignInCredentialsError';
  }
}
function isSignInRejection(error: unknown): boolean {
  return error instanceof SignInCredentialsError || (typeof error === 'object' && error !== null && (error as any).authType === SIGN_IN_ERROR_MARKER);
}
function isEnumerationMessage(text: string): boolean {
  return text.includes('user_not_found') || text.includes('user_already_exists') || text.includes('already exists') || text.includes('already registered') || text.includes('no account found');
}
export function formatAuthErrorMessage(error: unknown, fallbackMessage = 'Something went wrong. Try again.'): string {
  if (!error) {
    return fallbackMessage;
  }
  if (isSignInRejection(error)) {
    return SIGN_IN_ERROR;
  }
  const rawMessage = typeof error === 'string' ? error : typeof (error as any)?.message === 'string' ? (error as any).message : '';
  const rawType = typeof (error as any)?.type === 'string' ? (error as any).type : '';
  const rawCode = typeof (error as any)?.code === 'number' ? (error as any).code : null;
  const combined = `${rawMessage} ${rawType}`.toLowerCase();
  if (combined.includes('cancelled') || combined.includes('cancel') || combined.includes('dismiss')) {
    return GOOGLE_CANCELLED;
  }
  if (combined.includes('user_invalid_token') || combined.includes('invalid token') || combined.includes('invalid_token') || combined.includes('invalid secret') || combined.includes('invalid credentials') || combined.includes('could not be verified')) {
    return 'That code is wrong or has expired. Check your email or get a new code.';
  }
  if (combined.includes('missing scope') || combined.includes('missing scopes') || combined.includes('unauthorized') || combined.includes('unauthorized_scope') || rawCode === 401) {
    return 'Your sign-in has expired. Enter your email to get a new code.';
  }
  if (combined.includes('rate_limit') || combined.includes('rate limit') || combined.includes('too many requests') || rawCode === 429) {
    return 'Too many tries. Wait a moment and try again.';
  }
  if (combined.includes('network') || combined.includes('failed to fetch') || combined.includes('connection is required') || combined.includes('offline') || rawCode === 0) {
    return 'Check your internet connection and try again.';
  }
  if (combined.includes('invalid email') || combined.includes('param email') || combined.includes('valid email')) {
    return 'Please enter a valid email address.';
  }
  const hasTechnicalJargon = /\[|\]|\{|\}|neon|exception|sqlite|jwt|schema|stack|eval|syntax|column|table|select|insert|undefined|null/i.test(rawMessage);
  if (rawMessage && !hasTechnicalJargon && rawMessage.length < 120 && !isEnumerationMessage(combined)) {
    return rawMessage;
  }
  return fallbackMessage;
}