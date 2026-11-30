import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth";

const m = vi.hoisted(() => ({
  getSessionWithStatus: vi.fn(),
  readAuthMeta: vi.fn(),
  getLocalUser: vi.fn(),
  startGoogleSignIn: vi.fn(),
  getUserData: vi.fn(),
  requestPasswordResetOtp: vi.fn(),
  resetPasswordWithOtp: vi.fn(),
  sendEmailOTP: vi.fn(),
  signInWithGoogleIdToken: vi.fn(),
  signOutUser: vi.fn(),
  verifyEmailOTP: vi.fn(),
  verifyResetOtp: vi.fn(),
  resetSyncState: vi.fn(),
  calls: [] as string[],
}));

vi.mock("@/libraries/auth", () => ({
  getSessionWithStatus: m.getSessionWithStatus,
}));
vi.mock("@/libraries/auth-meta", () => ({ readAuthMeta: m.readAuthMeta }));
vi.mock("@/services/local-data", () => ({
  getLocalUser: m.getLocalUser,
  // no most-recent-user fallback exported: importing one would fail loudly.
}));
vi.mock("@/services/oauth", () => ({ startGoogleSignIn: m.startGoogleSignIn }));
vi.mock("@/services/sync", () => ({ resetSyncState: m.resetSyncState }));
vi.mock("@/services/user", () => ({
  getUserData: m.getUserData,
  requestPasswordResetOtp: m.requestPasswordResetOtp,
  resetPasswordWithOtp: m.resetPasswordWithOtp,
  sendEmailOTP: m.sendEmailOTP,
  signInWithGoogleIdToken: m.signInWithGoogleIdToken,
  signOutUser: m.signOutUser,
  verifyEmailOTP: m.verifyEmailOTP,
  verifyResetOtp: m.verifyResetOtp,
}));

const user = (id: string) =>
  ({ id, userId: id, email: `${id}@example.com` }) as any;

beforeEach(() => {
  vi.clearAllMocks();
  m.calls.length = 0;
  m.getSessionWithStatus.mockResolvedValue({ status: "offline" });
  m.readAuthMeta.mockResolvedValue({
    mode: "none",
    userId: null,
    sessionSecret: null,
  });
  m.getLocalUser.mockResolvedValue(null);
  m.getUserData.mockResolvedValue(null);
  m.signOutUser.mockImplementation(async () => {
    m.calls.push("signOut");
    return true;
  });
  m.resetSyncState.mockImplementation(() => {
    m.calls.push("resetSync");
  });
  useAuthStore.setState({
    user: null,
    isLoading: true,
    otpChallenge: null,
    sessionLost: false,
    showLaunchReauthPrompt: false,
  });
});

describe("auth store session lifecycle", () => {
  it("boots online from the remote session", async () => {
    m.getSessionWithStatus.mockResolvedValue({
      status: "authenticated",
      user: { id: "u1" },
    });
    m.getUserData.mockResolvedValue(user("u1"));
    await useAuthStore.getState().checkSession();
    expect(useAuthStore.getState().user).toMatchObject({ userId: "u1" });
    expect(useAuthStore.getState().sessionLost).toBe(false);
    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  it("boots offline from the exact meta.userId only", async () => {
    m.getSessionWithStatus.mockResolvedValue({ status: "offline" });
    m.readAuthMeta.mockResolvedValue({
      mode: "authenticated",
      userId: "u-offline",
      sessionSecret: "jwt",
    });
    m.getLocalUser.mockResolvedValue(user("u-offline"));
    await useAuthStore.getState().checkSession();
    expect(m.getLocalUser).toHaveBeenCalledTimes(1);
    expect(m.getLocalUser).toHaveBeenCalledWith("u-offline");
    expect(useAuthStore.getState().user).toMatchObject({ userId: "u-offline" });
  });

  it("fails closed when no exact cached user exists", async () => {
    m.readAuthMeta.mockResolvedValue({
      mode: "authenticated",
      userId: "missing",
      sessionSecret: null,
    });
    m.getLocalUser.mockResolvedValue(null);
    await useAuthStore.getState().checkSession();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().sessionLost).toBe(false);
  });

  it("a 401 never signs out and never sets sessionLost", async () => {
    m.getSessionWithStatus.mockResolvedValue({ status: "unauthorized" });
    m.readAuthMeta.mockResolvedValue({
      mode: "authenticated",
      userId: "u-401",
      sessionSecret: null,
    });
    m.getLocalUser.mockResolvedValue(user("u-401"));
    await useAuthStore.getState().checkSession();
    expect(useAuthStore.getState().user).toMatchObject({ userId: "u-401" });
    expect(useAuthStore.getState().sessionLost).toBe(false);
    expect(m.signOutUser).not.toHaveBeenCalled();
  });

  it("a JWT/session failure clears the user without reauth prompts", async () => {
    m.getSessionWithStatus.mockResolvedValue({
      status: "authenticated",
      user: { id: "u1" },
    });
    m.getUserData.mockResolvedValue(null);
    await useAuthStore.getState().checkSession();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().sessionLost).toBe(false);
    expect(useAuthStore.getState().showLaunchReauthPrompt).toBe(false);
  });

  it("switching users is a sign-out before the new sign-in", async () => {
    useAuthStore.setState({ user: user("user-a") });
    m.verifyEmailOTP.mockImplementation(async () => {
      m.calls.push("verifyOTP");
      return user("user-b");
    });

    await useAuthStore.getState().verifyOTP("123456", "b@example.com");

    expect(m.signOutUser).toHaveBeenCalledTimes(1);
    expect(m.calls.indexOf("signOut")).toBeLessThan(
      m.calls.indexOf("verifyOTP"),
    );
    expect(m.resetSyncState).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user).toMatchObject({ userId: "user-b" });
  });

  it("sign-out resets sync state and rethrows the canonical failure", async () => {
    m.signOutUser.mockRejectedValue(new Error("Sign-out failed"));
    const error = await useAuthStore
      .getState()
      .signOut()
      .catch((e: any) => e);
    expect(error.message).toBe("Sign-out failed");
    expect(m.resetSyncState).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  it("logout is an alias of signOut", async () => {
    await useAuthStore.getState().logout();
    expect(m.signOutUser).toHaveBeenCalledTimes(1);
    expect(m.resetSyncState).toHaveBeenCalledTimes(1);
  });
});
