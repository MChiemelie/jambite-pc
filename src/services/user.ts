import { invoke } from '@tauri-apps/api/core';
import { subjectMap } from '@/data/subjects';
import { FORGOT_OTP_FALLBACK, FORGOT_SEND_FALLBACK, SEND_CODE_FALLBACK, SIGN_OUT_FAILED, VERIFY_CODE_FALLBACK } from '@/helpers/auth-copy';
import { SignInCredentialsError } from '@/helpers/auth-error';
import { authClient, getJwt, getSessionAccount } from '@/libraries/auth';
import { clearAuthMeta, readAuthMeta, writeAuthMeta } from '@/libraries/auth-meta';
import { deleteAccount as apiDeleteAccount, getUserProfile, updateUserProfile } from '@/libraries/web-api';
import { deleteUserData, getLocalUser, saveLocalUser } from '@/services/local-data';
import { AuthServerError } from '@/services/oauth';
import { clearSyncWatermark } from '@/services/sync';

import type { User } from '@/types';
function errorMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  const message = (error as any)?.message;
  return typeof message === 'string' ? message : '';
}
function isNetworkError(error: unknown): boolean {
  const code = (error as any)?.code;
  const message = errorMessage(error).toLowerCase();
  return code === 0 || /network|fetch|offline|connection is required/.test(message);
}
function isEnumerationError(error: unknown): boolean {
  if (!error) return false;
  const code = (error as any)?.code;
  const text = `${errorMessage(error)} ${String((error as any)?.type ?? '')}`.toLowerCase();
  return code === 409 || /user_not_found|user_already_exists|already exists|already registered|account exists|email exists|not found/.test(text);
}
const PROFILE_FIELDS = ['fullname', 'firstname', 'lastname', 'birthday', 'gender', 'phone', 'location', 'subjects'] as const;
function normalizeSubjects(subjects: unknown): string[] | undefined {
  if (!Array.isArray(subjects)) return undefined;
  const slugs = subjects.map((subject) => {
    const key = String(subject);
    return subjectMap[key] ?? key.toLowerCase();
  });
  return Array.from(new Set(slugs));
}
function mapRemoteUser(raw: any): User {
  const userId = raw.userId ?? raw.id;
  return { ...raw, id: userId, userId, emailVerified: Boolean(raw.emailVerified) } as User;
}
async function persistSessionUser(sessionUser: Record<string, unknown>, jwt?: string | null): Promise<User> {
  const userId = String(sessionUser.id);
  const remote = await getUserProfile();
  const local = await getLocalUser(userId);
  let user: User;
  if (remote) {
    user = mapRemoteUser(remote);
    if (local) {
      user.currentStreak = Math.max(user.currentStreak ?? 0, local.currentStreak ?? 0);
      user.longestStreak = Math.max(user.longestStreak ?? 0, local.longestStreak ?? 0);
      user.lastPractice = (user.lastPractice as string) ?? local.lastPractice;
    }
  } else if (local) {
    user = local;
  } else {
    user = { id: userId, userId, email: String(sessionUser.email ?? ''), fullname: String(sessionUser.name ?? ''), currentStreak: 0, longestStreak: 0 } as User;
  }
  user.emailVerified = Boolean(sessionUser.emailVerified);
  await saveLocalUser(user, true);
  const token = jwt ?? (await getJwt());
  await writeAuthMeta({ mode: 'authenticated', userId, sessionSecret: token });
  return user;
}
export const sendEmailOTP = async ({ email, fullname, password, isSignUp }: { email: string; fullname?: string; password?: string; isSignUp?: boolean }) => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Check your internet connection and try again.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (isSignUp) {
    const { error: signUpError } = await (authClient as any).signUp.email({ email: normalizedEmail, name: fullname?.trim() || normalizedEmail.split('@')[0], password: password || '' });
    if (signUpError && !isEnumerationError(signUpError)) {
      throw new Error(SEND_CODE_FALLBACK);
    }
  } else {
    const { data, error: signInError } = await (authClient as any).signIn.email({ email: normalizedEmail, password: password || '' });
    if (signInError || !data?.user) {
      if (isNetworkError(signInError)) {
        throw new Error(errorMessage(signInError) || 'Check your internet connection and try again.');
      }
      throw new SignInCredentialsError();
    }
    if (data.user.emailVerified) {
      return { email: normalizedEmail, userId: data.user.id, fullname: fullname?.trim() || null, emailVerified: true };
    }
  }
  const { error: otpError } = await (authClient as any).emailOtp.sendVerificationOtp({ email: normalizedEmail, type: 'email-verification' });
  if (otpError && !isEnumerationError(otpError)) {
    throw new Error(SEND_CODE_FALLBACK);
  }
  const sessionUser = await getSessionAccount();
  return { email: normalizedEmail, userId: (sessionUser as any)?.id ?? '', fullname: fullname?.trim() || null, emailVerified: false };
};
export const verifyEmailOTP = async ({ secret, email }: { secret: string; email: string }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const { error: verifyError } = await (authClient as any).emailOtp.verifyEmail({ email: normalizedEmail, otp: secret.trim() });
  if (verifyError) {
    throw new Error(VERIFY_CODE_FALLBACK);
  }
  const sessionUser = await getSessionAccount();
  if (!sessionUser) {
    throw new Error('Session not found after verification.');
  }
  return persistSessionUser(sessionUser);
};
export const signInWithGoogleIdToken = async ({ idToken, accessToken }: { idToken: string; accessToken: string }): Promise<User> => {
  const { data, error } = await (authClient as any).signIn.social({ provider: 'google', idToken: { token: idToken, accessToken } });
  if (error || !data?.user) {
    throw new AuthServerError(error);
  }
  return persistSessionUser(data.user);
};
export async function requestPasswordResetOtp(email: string) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Check your internet connection and try again.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { error } = await (authClient as any).emailOtp.sendVerificationOtp({ email: normalizedEmail, type: 'forget-password' });
  if (error && !isEnumerationError(error)) {
    throw new Error(FORGOT_SEND_FALLBACK);
  }
  return { email: normalizedEmail };
}
export async function verifyResetOtp(email: string, otp: string) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Check your internet connection and try again.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { error } = await (authClient as any).emailOtp.checkVerificationOtp({ email: normalizedEmail, otp: otp.trim(), type: 'forget-password' });
  if (error) {
    throw new Error(FORGOT_OTP_FALLBACK);
  }
  return true;
}
export async function resetPasswordWithOtp(email: string, otp: string, password: string) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Check your internet connection and try again.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await (authClient as any).emailOtp.resetPasswordEmailOTP({ email: normalizedEmail, otp: otp.trim(), password: password.trim() });
  if (error) {
    throw new Error('Could not reset your password. Try again.');
  }
  if (data && (data as any).success === false) {
    throw new Error('Could not reset your password. Try again.');
  }
  return true;
}
export const getUserData = async (): Promise<User | null> => {
  const sessionUser = await getSessionAccount();
  if (sessionUser) {
    try {
      return await persistSessionUser(sessionUser);
    } catch (error) {
      console.warn('Failed to load remote profile:', errorMessage(error));
      const local = await getLocalUser(String(sessionUser.id));
      if (local) return local;
    }
  }
  const meta = await readAuthMeta();
  if (meta.mode === 'authenticated' && meta.userId) {
    return getLocalUser(meta.userId);
  }
  return null;
};
export const updateProfile = async (updates: Record<string, unknown>) => {
  const current = await getUserData();
  if (!current) throw new Error('Not authenticated');
  const subjects = normalizeSubjects(updates.subjects);
  const merged = { ...current, ...updates } as User;
  if (subjects) merged.subjects = subjects;
  await saveLocalUser(merged, false);
  const payload: Record<string, unknown> = {};
  for (const key of PROFILE_FIELDS) {
    if (key in updates) {
      payload[key] = key === 'subjects' ? subjects : updates[key];
    }
  }
  if (Object.keys(payload).length > 0) {
    const ok = await updateUserProfile(payload);
    if (ok) await saveLocalUser(merged, true);
  }
  return merged;
};
export const signOutUser = async () => {
  try {
    try {
      await authClient.signOut();
    } catch (error: any) {
      if (error?.code !== 401 && error?.code !== 404) throw error;
    }
    try {
      await invoke('clear_auth_cookies');
    } catch {}
    await clearAuthMeta();
  } catch {
    throw new Error(SIGN_OUT_FAILED);
  }
  return true;
};
export const deleteAccount = async () => {
  const currentUser = await getUserData();
  if (!currentUser) {
    throw new Error('No active account is available.');
  }
  const result = await apiDeleteAccount();
  if (!result.ok) {
    throw new Error(result.error || 'Failed to delete account on server');
  }
  await deleteUserData(currentUser.userId || (currentUser as any).id);
  clearSyncWatermark();
  await signOutUser();
  return true;
};