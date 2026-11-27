import { invoke } from "@tauri-apps/api/core";
import { subjectMap } from "@/data/subjects";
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
  getMostRecentLocalUser,
  saveLocalUser,
} from "@/services/local-data";
import { clearSyncWatermark } from "@/services/sync";
import type { User } from "@/types";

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
      trials: 0,
      tokens: 0,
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
    throw new Error("Internet connection is required to request an OTP.");
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (isSignUp) {
    const { error: signUpError } = await (authClient as any).signUp.email({
      email: normalizedEmail,
      name: fullname?.trim() || normalizedEmail.split("@")[0],
      password: password || "",
    });

    // Already registered is fine — the account exists, we just verify it.
    if (signUpError) {
      const msg = (signUpError as any)?.message?.toLowerCase() || "";
      if (!msg.includes("already") && !msg.includes("exist")) {
        throw new Error(
          (signUpError as any)?.message || "Failed to create account.",
        );
      }
    }
  } else {
    const { data, error: signInError } = await (authClient as any).signIn.email(
      {
        email: normalizedEmail,
        password: password || "",
      },
    );

    if (signInError || !data?.user) {
      throw new Error(
        (signInError as any)?.message || "Email or password is incorrect.",
      );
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

  if (otpError) {
    throw new Error(
      (otpError as any)?.message || "Failed to send verification code.",
    );
  }

  const sessionUser = await getSessionAccount();

  return {
    email: normalizedEmail,
    userId: (sessionUser as any)?.id ?? "",
    fullname: fullname?.trim() || null,
    emailVerified: false,
  };
};

/** Sends a fresh email-verification code without touching the session. */
export const resendEmailVerificationOtp = async (email: string) => {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Internet connection is required to resend the code.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const { error } = await (authClient as any).emailOtp.sendVerificationOtp({
    email: normalizedEmail,
    type: "email-verification",
  });
  if (error) {
    throw new Error(
      (error as any)?.message || "Failed to resend the verification code.",
    );
  }
  return true;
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
    throw new Error(
      (verifyError as any)?.message || "Invalid or expired code.",
    );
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
    throw new Error(
      (error as any)?.message || "Google sign-in could not be completed.",
    );
  }

  return persistSessionUser(data.user);
};

/** Request a password-reset OTP. */
export async function requestPasswordResetOtp(email: string) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error(
      "Internet connection is required to request a password reset.",
    );
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { error } = await (authClient as any).emailOtp.sendVerificationOtp({
    email: normalizedEmail,
    type: "forget-password",
  });
  if (error) {
    throw new Error(
      (error as any)?.message || "Failed to send verification code.",
    );
  }
  return { email: normalizedEmail };
}

/** Verify the password-reset OTP. */
export async function verifyResetOtp(email: string, otp: string) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Internet connection is required to verify the code.");
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { error } = await (authClient as any).emailOtp.checkVerificationOtp({
    email: normalizedEmail,
    otp: otp.trim(),
    type: "forget-password",
  });
  if (error) {
    throw new Error((error as any)?.message || "Invalid or expired code.");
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
    throw new Error("Internet connection is required to reset your password.");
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
    throw new Error((error as any)?.message || "Failed to reset password.");
  }
  if (data && (data as any).success === false) {
    throw new Error("Failed to reset password.");
  }
  return true;
}

/** Get the signed-in user, or the cached offline user. */
export const getUserData = async (): Promise<User | null> => {
  const sessionUser = await getSessionAccount();

  if (sessionUser) {
    try {
      return await persistSessionUser(sessionUser);
    } catch (error) {
      console.error("Failed to load remote profile:", error);
      const local = await getLocalUser(String(sessionUser.id));
      if (local) return local;
    }
  }

  const meta = await readAuthMeta();
  if (meta.mode === "authenticated" && meta.userId) {
    const local = await getLocalUser(meta.userId);
    if (local) return local;
    return getMostRecentLocalUser();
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

/** Signs out on the server and clears the local JWT. Local data is kept. */
export const signOutUser = async () => {
  try {
    await authClient.signOut();
  } catch (error: any) {
    if (error?.code !== 401 && error?.code !== 404) {
      console.warn("[auth] signOut warning:", error);
    }
  }
  try {
    await invoke("clear_auth_cookies");
  } catch {
    // Non-Tauri (browser dev) — nothing to clear.
  }
  await clearAuthMeta();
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
