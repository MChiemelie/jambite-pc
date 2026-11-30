import { create } from "zustand";
import { getSessionWithStatus } from "@/libraries/auth";
import { readAuthMeta } from "@/libraries/auth-meta";
import { getLocalUser } from "@/services/local-data";
import { startGoogleSignIn } from "@/services/oauth";
import { resetSyncState } from "@/services/sync";
import {
  getUserData,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  sendEmailOTP,
  signInWithGoogleIdToken,
  signOutUser,
  verifyEmailOTP,
  verifyResetOtp,
} from "@/services/user";
import type { User } from "@/types";

interface OtpChallenge {
  email: string;
  userId?: string;
  fullname?: string | null;
  emailVerified?: boolean;
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  otpChallenge: OtpChallenge | null;
  sessionLost: boolean;
  showLaunchReauthPrompt: boolean;

  checkSession: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  setSessionLost: (lost: boolean) => void;
  dismissLaunchReauthPrompt: () => void;
  loginWithGoogle: () => Promise<boolean>;
  logout: () => Promise<void>;
  /** Canonical name for logout; both names share one implementation. */
  signOut: () => Promise<void>;
  sendOTP: (
    email: string,
    fullname?: string,
    password?: string,
    isSignUp?: boolean,
  ) => Promise<OtpChallenge>;
  verifyOTP: (
    secret: string,
    email?: string,
    fullname?: string | null,
  ) => Promise<void>;
  clearOTPChallenge: () => void;
  requestPasswordReset: (email: string) => Promise<void>;
  verifyPasswordResetOtp: (email: string, otp: string) => Promise<void>;
  resetPassword: (
    email: string,
    otp: string,
    password: string,
  ) => Promise<void>;
}

/**
 * Starting a new session while someone else is signed in is a real sign-out
 * followed by a sign-in — never an implicit swap of the cached user/JWT.
 */
async function endCurrentSession(current: User | null): Promise<void> {
  if (!current) return;
  await signOutUser();
  resetSyncState();
}

const CLEARED = {
  user: null,
  otpChallenge: null,
  sessionLost: false,
  showLaunchReauthPrompt: false,
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  otpChallenge: null,
  sessionLost: false,
  showLaunchReauthPrompt: false,

  checkSession: async () => {
    set({ isLoading: true });
    // Check the remote session directly: getUserData() includes the offline
    // cache, which would hide a revoked session.
    const lookup = await getSessionWithStatus().catch(
      () => ({ status: "offline" }) as const,
    );

    if (lookup.status === "authenticated") {
      const user = await getUserData().catch(() => null);
      set({ ...CLEARED, user, isLoading: false });
      return;
    }

    // Offline, anonymous or a 401: boot from meta.userId ONLY. Getting the
    // most-recent local user would silently switch accounts. A 401 is not a
    // sign-out and never sets sessionLost.
    const meta = await readAuthMeta().catch(() => null);
    const cached =
      meta?.mode === "authenticated" && meta.userId
        ? await getLocalUser(meta.userId).catch(() => null)
        : null;
    set({ ...CLEARED, user: cached ?? null, isLoading: false });
  },

  refreshUser: async () => {
    const user = await getUserData().catch(() => null);
    set({ user });
    return user;
  },

  setSessionLost: (lost) => set({ sessionLost: lost }),

  dismissLaunchReauthPrompt: () => set({ showLaunchReauthPrompt: false }),

  loginWithGoogle: async () => {
    set({ isLoading: true });
    try {
      await endCurrentSession(get().user);
      // The loopback server hands us Google tokens; Better Auth mints the
      // session from the id token. Tokens are never logged.
      const tokens = await startGoogleSignIn();
      const user = await signInWithGoogleIdToken(tokens);
      set({ ...CLEARED, user, isLoading: false });
      return true;
    } catch (error) {
      console.warn(
        "[auth] loginWithGoogle failed:",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  signOut: async () => {
    set({ isLoading: true });
    try {
      await signOutUser();
    } finally {
      // Feature-2 sync state (including the pull watermark) is always reset.
      resetSyncState();
      set({ ...CLEARED, isLoading: false });
    }
  },

  logout: async () => {
    await get().signOut();
  },

  sendOTP: async (
    email: string,
    fullname?: string,
    password?: string,
    isSignUp: boolean = false,
  ) => {
    await endCurrentSession(get().user);
    const challenge = await sendEmailOTP({
      email,
      fullname,
      password,
      isSignUp,
    });
    set({ otpChallenge: challenge });
    return challenge;
  },

  verifyOTP: async (secret: string, email?: string) => {
    await endCurrentSession(get().user);
    const user = await verifyEmailOTP({
      secret,
      email: email || "",
    });
    set({ ...CLEARED, user, isLoading: false });
  },

  clearOTPChallenge: () => set({ otpChallenge: null }),

  requestPasswordReset: async (email: string) => {
    await requestPasswordResetOtp(email);
  },

  verifyPasswordResetOtp: async (email: string, otp: string) => {
    await verifyResetOtp(email, otp);
  },

  resetPassword: async (email: string, otp: string, password: string) => {
    await resetPasswordWithOtp(email, otp, password);
  },
}));
