import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FORGOT_OTP_FALLBACK, VERIFY_CODE_FALLBACK } from "@/helpers/auth-copy";
import {
  formatAuthErrorMessage,
  SIGN_IN_ERROR,
  SignInCredentialsError,
} from "@/helpers/auth-error";
import { AuthServerError } from "@/services/oauth";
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

const m = vi.hoisted(() => ({
  signInEmail: vi.fn(),
  signInSocial: vi.fn(),
  signUpEmail: vi.fn(),
  sendVerificationOtp: vi.fn(),
  verifyEmail: vi.fn(),
  checkVerificationOtp: vi.fn(),
  resetPasswordEmailOTP: vi.fn(),
  signOut: vi.fn(),
  getSessionAccount: vi.fn(),
  getJwt: vi.fn(),
  getUserProfile: vi.fn(),
  getLocalUser: vi.fn(),
  saveLocalUser: vi.fn(),
  readAuthMeta: vi.fn(),
  writeAuthMeta: vi.fn(),
  clearAuthMeta: vi.fn(),
}));

vi.mock("@/libraries/auth", () => ({
  authClient: {
    signIn: { email: m.signInEmail, social: m.signInSocial },
    signUp: { email: m.signUpEmail },
    emailOtp: {
      sendVerificationOtp: m.sendVerificationOtp,
      verifyEmail: m.verifyEmail,
      checkVerificationOtp: m.checkVerificationOtp,
      resetPasswordEmailOTP: m.resetPasswordEmailOTP,
    },
    signOut: m.signOut,
  },
  getSessionAccount: m.getSessionAccount,
  getJwt: m.getJwt,
}));
vi.mock("@/libraries/web-api", () => ({
  getUserProfile: m.getUserProfile,
  updateUserProfile: vi.fn(),
  deleteAccount: vi.fn(),
}));
vi.mock("@/services/local-data", () => ({
  getLocalUser: m.getLocalUser,
  saveLocalUser: m.saveLocalUser,
  deleteUserData: vi.fn(),
  // NOTE: no most-recent-user fallback is mocked — any import of one fails.
}));
vi.mock("@/libraries/auth-meta", () => ({
  readAuthMeta: m.readAuthMeta,
  writeAuthMeta: m.writeAuthMeta,
  clearAuthMeta: m.clearAuthMeta,
}));
vi.mock("@/services/sync", () => ({
  clearSyncWatermark: vi.fn(),
  resetSyncState: vi.fn(),
}));

const mockedInvoke = vi.mocked(invoke);

beforeEach(() => {
  vi.clearAllMocks();
  mockedInvoke.mockReset();
  mockedInvoke.mockResolvedValue(undefined as never);
  m.getSessionAccount.mockResolvedValue(null);
  m.getJwt.mockResolvedValue(null);
  m.getUserProfile.mockResolvedValue(null);
  m.getLocalUser.mockResolvedValue(null);
  m.saveLocalUser.mockResolvedValue(undefined);
  m.readAuthMeta.mockResolvedValue({
    mode: "none",
    userId: null,
    sessionSecret: null,
  });
  m.writeAuthMeta.mockResolvedValue(undefined);
  m.clearAuthMeta.mockResolvedValue(undefined);
  m.signOut.mockResolvedValue(undefined);
  m.signInSocial.mockResolvedValue({
    error: { message: "server rejected" },
    data: null,
  });
  m.sendVerificationOtp.mockResolvedValue({ error: null });
});

describe("no-enumeration auth services", () => {
  it("sign-in bad credentials always shows the single generic message", async () => {
    m.signInEmail.mockResolvedValue({
      error: { message: "user_not_found: no account exists", status: 404 },
      data: null,
    });

    const error = await sendEmailOTP({
      email: "Some.One@Example.com",
      password: "wrong",
    }).catch((e: any) => e);

    expect(error).toBeInstanceOf(SignInCredentialsError);
    expect(error.message).toBe(SIGN_IN_ERROR);
    expect(error.message).not.toContain("user_not_found");
    expect(formatAuthErrorMessage(error, "other")).toBe(SIGN_IN_ERROR);
    expect(m.sendVerificationOtp).not.toHaveBeenCalled();
  });

  it("sign-up swallows an existing-email error and follows the same OTP path", async () => {
    m.signUpEmail.mockResolvedValue({
      error: { message: "user_already_exists", code: 409 },
    });
    m.getSessionAccount.mockResolvedValue({ id: "user-1" });

    const existing = await sendEmailOTP({
      email: "a@b.com",
      fullname: "Ada",
      password: "secret123",
      isSignUp: true,
    });
    expect(m.sendVerificationOtp).toHaveBeenCalledWith({
      email: "a@b.com",
      type: "email-verification",
    });

    vi.clearAllMocks();
    m.getSessionAccount.mockResolvedValue({ id: "user-1" });
    m.sendVerificationOtp.mockResolvedValue({ error: null });
    m.signUpEmail.mockResolvedValue({ error: null });
    const fresh = await sendEmailOTP({
      email: "a@b.com",
      fullname: "Ada",
      password: "secret123",
      isSignUp: true,
    });
    expect(fresh).toEqual(existing);
  });

  it("forgot-password continues to the OTP step whether or not the email exists", async () => {
    m.sendVerificationOtp.mockResolvedValue({
      error: { message: "user_not_found" },
    });
    const unknown = await requestPasswordResetOtp("nobody@example.com");
    expect(unknown).toEqual({ email: "nobody@example.com" });

    m.sendVerificationOtp.mockResolvedValue({ error: null });
    const known = await requestPasswordResetOtp("nobody@example.com");
    expect(known).toEqual(unknown);
  });

  it("forgot-password OTP errors use one canonical message", async () => {
    m.checkVerificationOtp.mockResolvedValue({
      error: { message: "user_not_found" },
    });
    await expect(verifyResetOtp("a@b.com", "000")).rejects.toThrow(
      FORGOT_OTP_FALLBACK,
    );

    m.checkVerificationOtp.mockResolvedValue({
      error: { message: "otp expired" },
    });
    await expect(verifyResetOtp("a@b.com", "000")).rejects.toThrow(
      FORGOT_OTP_FALLBACK,
    );
  });

  it("inline OTP and reset errors use canonical fallbacks", async () => {
    m.verifyEmail.mockResolvedValue({
      error: { message: "raw technical detail" },
    });
    await expect(
      verifyEmailOTP({ secret: "1", email: "a@b.com" }),
    ).rejects.toThrow(VERIFY_CODE_FALLBACK);

    m.resetPasswordEmailOTP.mockResolvedValue({
      error: { message: "user_not_found" },
    });
    await expect(
      resetPasswordWithOtp("a@b.com", "1", "longenough"),
    ).rejects.toThrow("Could not reset your password. Try again.");
  });
});

describe("session / Google boundaries", () => {
  it("looks up only the exact cached user from meta, never the most recent", async () => {
    m.readAuthMeta.mockResolvedValue({
      mode: "authenticated",
      userId: "user-exact",
      sessionSecret: null,
    });
    expect(await getUserData()).toBe(null);
    expect(m.getLocalUser).toHaveBeenCalledTimes(1);
    expect(m.getLocalUser).toHaveBeenCalledWith("user-exact");

    m.getLocalUser.mockResolvedValue({
      id: "user-exact",
      userId: "user-exact",
    });
    expect(await getUserData()).toMatchObject({ userId: "user-exact" });
  });

  it("swallows 401 on sign-out, throws canonical copy on real failure", async () => {
    m.signOut.mockRejectedValue({ code: 401 });
    await expect(signOutUser()).resolves.toBe(true);

    m.signOut.mockRejectedValue(new Error("server exploded"));
    m.clearAuthMeta.mockClear();
    await expect(signOutUser()).rejects.toThrow("Sign-out failed");
    expect(m.clearAuthMeta).not.toHaveBeenCalled();
  });

  it("distinguishes a Better Auth failure from a Google failure", async () => {
    m.signInEmail.mockResolvedValue({ error: null, data: null });
    const error = await signInWithGoogleIdToken({
      idToken: "token",
      accessToken: "access",
    }).catch((e: any) => e);
    expect(error).toBeInstanceOf(AuthServerError);
    expect(error.message).toBe("Better Auth or the server failed.");
  });
});
