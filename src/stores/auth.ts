import { create } from "zustand";
import { getSessionAccount } from "@/libraries/auth";
import { readAuthMeta } from "@/libraries/auth-meta";
import { getLocalUser, getMostRecentLocalUser } from "@/services/local-data";
import { startGoogleSignIn } from "@/services/oauth";
import { resetSyncState } from "@/services/sync";
import {
  getUserData,
  requestPasswordResetOtp,
  resendEmailVerificationOtp,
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
  resendVerificationOtp: (email: string) => Promise<void>;
  logout: () => Promise<void>;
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

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  otpChallenge: null,
  sessionLost: false,
  showLaunchReauthPrompt: false,

  checkSession: async () => {
    set({ isLoading: true });
    // Check the *remote* session directly: getUserData() falls back to the
    // cached local user, which would hide a revoked session.
    const remoteSession = await getSessionAccount().catch(() => null);
    const sessionUser = remoteSession
      ? await getUserData().catch(() => null)
      : null;

    if (sessionUser) {
      set({
        user: sessionUser,
        isLoading: false,
        sessionLost: false,
        showLaunchReauthPrompt: false,
      });

      return;
    }

    // No remote session. If we have a cached user, the session was revoked.
    const meta = await readAuthMeta().catch(() => null);
    if (meta?.mode === "authenticated" && meta.userId) {
      const local =
        (await getLocalUser(meta.userId).catch(() => null)) ??
        (await getMostRecentLocalUser().catch(() => null));
      if (local) {
        set({
          user: local,
          isLoading: false,
          sessionLost: true,
          showLaunchReauthPrompt: true,
        });
        return;
      }
    }

    set({ user: null, isLoading: false });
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
      // The loopback server hands us Google tokens; Better Auth mints the
      // session from the id token.
      const tokens = await startGoogleSignIn();
      const user = await signInWithGoogleIdToken(tokens);
      set({
        user,
        isLoading: false,
        sessionLost: false,
        showLaunchReauthPrompt: false,
      });
      return true;
    } catch (error) {
      console.error("[auth] loginWithGoogle failed:", error);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  resendVerificationOtp: async (email: string) => {
    await resendEmailVerificationOtp(email);
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await signOutUser();
    } catch (error) {
      console.error("[auth] logout failed:", error);
    }
    resetSyncState();
    set({
      user: null,
      isLoading: false,
      otpChallenge: null,
      sessionLost: false,
      showLaunchReauthPrompt: false,
    });
  },

  sendOTP: async (
    email: string,
    fullname?: string,
    password?: string,
    isSignUp: boolean = false,
  ) => {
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
    const user = await verifyEmailOTP({
      secret,
      email: email || "",
    });
    set({
      otpChallenge: null,
      user,
      isLoading: false,
      sessionLost: false,
      showLaunchReauthPrompt: false,
    });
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
