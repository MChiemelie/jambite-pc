import { invoke } from "@tauri-apps/api/core";
import { subjectMap } from "@/data/subjects";
import {
  FORGOT_OTP_FALLBACK,
  FORGOT_SEND_FALLBACK,
  SEND_CODE_FALLBACK,
  SIGN_OUT_FAILED,
  VERIFY_CODE_FALLBACK,
} from "@/helpers/auth-copy";
import { SignInCredentialsError } from "@/helpers/auth-error";
import { authClient, getJwt, getSessionAccount } from "@/libraries/auth";
import {
  clearAuthMeta,
  readAuthMeta,
  writeAuthMeta,
} from "@/libraries/auth-meta";
import {
  deleteAccount as apiDeleteAccount,
  getUserProfile,
  updateUserProfile,
} from "@/libraries/web-api";
import {
  deleteUserData,
  getLocalUser,
  saveLocalUser,
} from "@/services/local-data";
import { AuthServerError } from "@/services/oauth";
import { clearSyncWatermark } from "@/services/sync";
import type { User } from "@/types";

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  const message = (error as any)?.message;
  return typeof message === "string" ? message : "";
}

function isNetworkError(error: unknown): boolean {
  const code = (error as any)?.code;
  const message = errorMessage(error).toLowerCase();
  return (
    code === 0 || /network|fetch|offline|connection is required/.test(message)
  );
}

/**
 * Detects a backend response that discloses whether an email is registered.
 * These are swallowed by sign-up / forgot-password so both paths are
 * indistinguishable to the caller.
 */
function isEnumerationError(error: unknown): boolean {
  if (!error) return false;
  const code = (error as any)?.code;
  const text =
    `${errorMessage(error)} ${String((error as any)?.type ?? "")}`.toLowerCase();
  return (
    code === 409 ||
    /user_not_found|user_already_exists|already exists|already registered|account exists|email exists|not found/.test(
      text,
    )
  );
}

/** Fields the web API accepts from `/api/user/update`. */
const PROFILE_FIELDS = [
  "fullname",
  "firstname",
  "lastname",
  "birthday",
  "gender",
  "phone",
  "location",
  "subjects",
] as const;

/** Map subject labels ("Mathematics") to the enum slugs the server stores. */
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
  return {
    ...raw,
    id: userId,
    userId,
    emailVerified: Boolean(raw.emailVerified),
  } as User;
}

/**
 * Merge the Better Auth session user with the remote profile (and any local
 * streak data), cache it locally, and persist the JWT for offline API calls.
 */
async function persistSessionUser(
  sessionUser: Record<string, unknown>,
  jwt?: string | null,
): Promise<User> {
  const userId = String(sessionUser.id);
  const remote = await getUserProfile();
  const local = await getLocalUser(userId);

  let user: User;
  if (remote) {
    user = mapRemoteUser(remote);
    if (local) {
      // Streaks stay device-local; keep the best of both.
      user.currentStreak = Math.max(
        user.currentStreak ?? 0,
        local.currentStreak ?? 0,
      );
      user.longestStreak = Math.max(
        user.longestStreak ?? 0,
        local.longestStreak ?? 0,
      );
      user.lastPractice = (user.lastPractice as string) ?? local.lastPractice;
    }
  } else if (local) {
    user = local;
  } else {
    user = {
      id: userId,
      userId,
      email: String(sessionUser.email ?? ""),
      fullname: String(sessionUser.name ?? ""),
      currentStreak: 0,
      longestStreak: 0,
    } as User;
  }

  user.emailVerified = Boolean(sessionUser.emailVerified);
  await saveLocalUser(user, true);

  const token = jwt ?? (await getJwt());
  await writeAuthMeta({ mode: "authenticated", userId, sessionSecret: token });

  return user;
}

/**
 * Create an account (sign-up) or sign in, then send a verification OTP.
 * The account must exist before an OTP can be sent.
 */
export const sendEmailOTP = async ({
  email,
  fullname,
  password,
  isSignUp,
}: {
  email: string;
  fullname?: string;
  password?: string;
  isSignUp?: boolean;
}) => {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Check your internet connection and try again.");
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (isSignUp) {
    const { error: signUpError } = await (authClient as any).signUp.email({
      email: normalizedEmail,
      name: fullname?.trim() || normalizedEmail.split("@")[0],
      password: password || "",
    });

    // An already-registered email is not an error here: the account exists,
    // so it follows the exact same OTP path as a brand-new account.
    if (signUpError && !isEnumerationError(signUpError)) {
      throw new Error(SEND_CODE_FALLBACK);
    }
  } else {
    const { data, error: signInError } = await (authClient as any).signIn.email(
      {
        email: normalizedEmail,
        password: password || "",
      },
    );

    if (signInError || !data?.user) {
      // Never surface the raw reason: it reveals whether the email exists.
      if (isNetworkError(signInError)) {
        throw new Error(
          errorMessage(signInError) ||
            "Check your internet connection and try again.",
        );
      }
      throw new SignInCredentialsError();
    }

    if (data.user.emailVerified) {
      return {
        email: normalizedEmail,
        userId: data.user.id,
        fullname: fullname?.trim() || null,
        emailVerified: true,
      };
    }
  }

  const { error: otpError } = await (
    authClient as any
  ).emailOtp.sendVerificationOtp({
    email: normalizedEmail,
    type: "email-verification",
  });

  // Swallow account-state errors so sign-up and sign-in are indistinguishable.
  if (otpError && !isEnumerationError(otpError)) {
    throw new Error(SEND_CODE_FALLBACK);
  }

  const sessionUser = await getSessionAccount();

  return {
    email: normalizedEmail,
    userId: (sessionUser as any)?.id ?? "",
    fullname: fullname?.trim() || null,
    emailVerified: false,
  };
};

/** Verify the OTP, then establish the session + JWT. */
export const verifyEmailOTP = async ({
  secret,
  email,
}: {
  secret: string;
  email: string;
}) => {
  const normalizedEmail = email.trim().toLowerCase();

  const { error: verifyError } = await (authClient as any).emailOtp.verifyEmail(
    {
      email: normalizedEmail,
      otp: secret.trim(),
    },
  );

  if (verifyError) {
    throw new Error(VERIFY_CODE_FALLBACK);
  }

  const sessionUser = await getSessionAccount();
  if (!sessionUser) {
    throw new Error("Session not found after verification.");
  }

  return persistSessionUser(sessionUser);
};

/**
 * Completes a Google sign-in from the id token the local loopback server
 * obtained. Better Auth verifies the token and sets the session cookie in the
 * Rust auth jar.
 */
export const signInWithGoogleIdToken = async ({
  idToken,
  accessToken,
}: {
  idToken: string;
  accessToken: string;
}): Promise<User> => {
  const { data, error } = await (authClient as any).signIn.social({
    provider: "google",
    idToken: { token: idToken, accessToken },
  });

  if (error || !data?.user) {
    // Distinguish a Google/token-exchange failure (handled in oauth.ts) from
    // a Better Auth / server failure. Never log the token itself.
    throw new AuthServerError(error);
  }

  return persistSessionUser(data.user);
};

/** Request a password-reset OTP. */
export async function requestPasswordResetOtp(email: string) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Check your internet connection and try again.");
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { error } = await (authClient as any).emailOtp.sendVerificationOtp({
    email: normalizedEmail,
    type: "forget-password",
  });
  // Whether the account exists or not, continue to the same OTP step.
  if (error && !isEnumerationError(error)) {
    throw new Error(FORGOT_SEND_FALLBACK);
  }
  return { email: normalizedEmail };
}

/** Verify the password-reset OTP. */
export async function verifyResetOtp(email: string, otp: string) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Check your internet connection and try again.");
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { error } = await (authClient as any).emailOtp.checkVerificationOtp({
    email: normalizedEmail,
    otp: otp.trim(),
    type: "forget-password",
  });
  // Same copy for a wrong code and for an unknown email — never enumerate.
  if (error) {
    throw new Error(FORGOT_OTP_FALLBACK);
  }
  return true;
}

/** Set a new password with the verified OTP. */
export async function resetPasswordWithOtp(
  email: string,
  otp: string,
  password: string,
) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Check your internet connection and try again.");
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await (
    authClient as any
  ).emailOtp.resetPasswordEmailOTP({
    email: normalizedEmail,
    otp: otp.trim(),
    password: password.trim(),
  });
  if (error) {
    throw new Error("Could not reset your password. Try again.");
  }
  if (data && (data as any).success === false) {
    throw new Error("Could not reset your password. Try again.");
  }
  return true;
}

/**
 * Get the signed-in user, or the exact cached user for the id in auth meta.
 * The most-recent-local-user fallback is intentionally gone: booting into a
 * different person's cache would be an implicit account switch.
 */
export const getUserData = async (): Promise<User | null> => {
  const sessionUser = await getSessionAccount();

  if (sessionUser) {
    try {
      return await persistSessionUser(sessionUser);
    } catch (error) {
      console.warn("Failed to load remote profile:", errorMessage(error));
      const local = await getLocalUser(String(sessionUser.id));
      if (local) return local;
    }
  }

  const meta = await readAuthMeta();
  if (meta.mode === "authenticated" && meta.userId) {
    // Exact id match only. No cached row means no user — fail closed.
    return getLocalUser(meta.userId);
  }

  return null;
};

/** Update the profile locally, then push the whitelisted fields to the web API. */
export const updateProfile = async (updates: Record<string, unknown>) => {
  const current = await getUserData();
  if (!current) throw new Error("Not authenticated");

  const subjects = normalizeSubjects(updates.subjects);
  const merged = { ...current, ...updates } as User;
  if (subjects) merged.subjects = subjects;

  await saveLocalUser(merged, false);

  const payload: Record<string, unknown> = {};
  for (const key of PROFILE_FIELDS) {
    if (key in updates) {
      payload[key] = key === "subjects" ? subjects : updates[key];
    }
  }

  if (Object.keys(payload).length > 0) {
    const ok = await updateUserProfile(payload);
    if (ok) await saveLocalUser(merged, true);
  }

  return merged;
};

/**
 * Signs out on the server and clears the local JWT. Local data is kept.
 * A 401/404 means the session is already gone and is treated as success;
 * every other failure throws with the canonical "Sign-out failed" copy.
 */
export const signOutUser = async () => {
  try {
    try {
      await authClient.signOut();
    } catch (error: any) {
      if (error?.code !== 401 && error?.code !== 404) throw error;
    }
    try {
      await invoke("clear_auth_cookies");
    } catch {
      // Non-Tauri (browser dev) — nothing to clear.
    }
    await clearAuthMeta();
  } catch {
    throw new Error(SIGN_OUT_FAILED);
  }
  return true;
};

/** Deletes the account on the server, wipes local rows, then signs out. */
export const deleteAccount = async () => {
  const currentUser = await getUserData();
  if (!currentUser) {
    throw new Error("No active account is available.");
  }

  const result = await apiDeleteAccount();
  if (!result.ok) {
    throw new Error(result.error || "Failed to delete account on server");
  }

  await deleteUserData(currentUser.userId || (currentUser as any).id);
  clearSyncWatermark();
  await signOutUser();
  return true;
};
