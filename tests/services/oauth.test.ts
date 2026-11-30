import { invoke } from "@tauri-apps/api/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AuthServerError,
  cancelGoogleSignIn,
  GOOGLE_AUTH_TIMEOUT_MS,
  GoogleCancelledError,
  GoogleOauthError,
  GoogleTimeoutError,
  startGoogleSignIn,
} from "@/services/oauth";

vi.mock("@/libraries/config", () => ({
  GOOGLE_CLIENT_ID: "desktop-client.apps.googleusercontent.com",
}));
vi.mock("@/helpers/pkce", () => ({
  generateCodeVerifier: () => "verifier-123",
  generateCodeChallenge: async () => "challenge-123",
  generateOAuthState: () => "state-123",
}));

const mockedInvoke = vi.mocked(invoke);

function outcomes(
  status: string,
  extra: Record<string, unknown> = {},
): (cmd: string, args: any) => Promise<any> {
  let count = 0;
  return (cmd: string, args: any) => {
    switch (cmd) {
      case "start_google_oauth":
        return Promise.resolve({
          flowId: `flow-${++count}`,
          port: 4567,
          url: "https://accounts.google.com/o/oauth2/v2/auth?state=state-123",
        });
      case "open_url":
      case "cancel_google_oauth":
        return Promise.resolve(undefined as never);
      case "google_oauth_outcome":
        return Promise.resolve({ status, ...extra } as never);
      default:
        return Promise.resolve(undefined as never);
    }
  };
}

async function advance(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
}

describe("Google sign-in flow", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockedInvoke.mockReset();
    (window as any).__TAURI_INTERNALS__ = {};
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete (window as any).__TAURI_INTERNALS__;
  });

  it("maps a cancelled outcome to the mobile copy", async () => {
    mockedInvoke.mockImplementation(outcomes("cancelled"));
    const pending = startGoogleSignIn().catch((e: any) => e);
    await advance(800);
    const error = await pending.catch((e: any) => e);
    expect(error).toBeInstanceOf(GoogleCancelledError);
    expect(error).toBeInstanceOf(GoogleOauthError);
    expect(error.message).toBe("Google sign-in was cancelled.");
    expect(mockedInvoke).toHaveBeenCalledWith("cancel_google_oauth", {
      flowId: "flow-1",
    });
  });

  it("keeps the timeout copy but waits 120 seconds", async () => {
    expect(GOOGLE_AUTH_TIMEOUT_MS).toBe(120_000);
    mockedInvoke.mockImplementation(outcomes("pending"));
    const pending = startGoogleSignIn().catch((e: any) => e);
    await advance(GOOGLE_AUTH_TIMEOUT_MS + 1_000);
    const error = await pending.catch((e: any) => e);
    expect(error).toBeInstanceOf(GoogleTimeoutError);
    expect(error.message).toBe("Google sign-in timed out. Please try again.");
  });

  it("types a state mismatch as a Google-side failure", async () => {
    mockedInvoke.mockImplementation(
      outcomes("google_or_token_exchange_failed", { error: "state_mismatch" }),
    );
    const pending = startGoogleSignIn().catch((e: any) => e);
    await advance(800);
    const error = await pending.catch((e: any) => e);
    expect(error).toBeInstanceOf(GoogleOauthError);
    expect(error.code).toBe("state_mismatch");
    expect(error.message).toBe("Google or the token exchange failed.");
    expect(error).not.toBeInstanceOf(AuthServerError);
  });

  it("types a stale/expired code as a Google-side failure", async () => {
    mockedInvoke.mockImplementation(
      outcomes("google_or_token_exchange_failed", { error: "stale_code" }),
    );
    const pending = startGoogleSignIn().catch((e: any) => e);
    await advance(800);
    const error = await pending.catch((e: any) => e);
    expect(error).toBeInstanceOf(GoogleOauthError);
    expect(error.code).toBe("stale_code");
  });

  it("distinguishes a server failure from a Google failure", async () => {
    mockedInvoke.mockImplementation(outcomes("better_auth_or_server_failed"));
    const pending = startGoogleSignIn().catch((e: any) => e);
    await advance(800);
    const error = await pending.catch((e: any) => e);
    expect(error).toBeInstanceOf(AuthServerError);
    expect(error.message).toBe("Better Auth or the server failed.");
    expect(error).not.toBeInstanceOf(GoogleOauthError);
  });

  it("reads nested tokens from the Rust outcome shape", async () => {
    mockedInvoke.mockImplementation(
      outcomes("tokens", {
        tokens: { idToken: "id-token", accessToken: "access-token" },
      }),
    );
    const pending = startGoogleSignIn().catch((e: any) => e);
    await advance(800);
    await expect(pending).resolves.toEqual({
      idToken: "id-token",
      accessToken: "access-token",
    });
    expect(mockedInvoke).toHaveBeenCalledWith("google_oauth_outcome", {
      flowId: "flow-1",
    });
  });

  it("supersedes a concurrent flow instead of accepting a stale outcome", async () => {
    let count = 0;
    mockedInvoke.mockImplementation((cmd: string, _args: any) => {
      switch (cmd) {
        case "start_google_oauth":
          return Promise.resolve({
            flowId: `flow-${++count}`,
            port: 4567,
            url: "https://accounts.google.com/o/oauth2/v2/auth",
          } as never);
        case "open_url":
        case "cancel_google_oauth":
          return Promise.resolve(undefined as never);
        case "google_oauth_outcome": {
          const flowId = _args?.flowId;
          return Promise.resolve(
            flowId === "flow-2"
              ? ({
                  status: "tokens",
                  tokens: { idToken: "id-2", accessToken: "a-2" },
                } as never)
              : ({ status: "pending" } as never),
          );
        }
        default:
          return Promise.resolve(undefined as never);
      }
    });

    const first = startGoogleSignIn().catch((e: any) => e);
    const second = startGoogleSignIn().catch((e: any) => e);
    await advance(2_000);

    await expect(second).resolves.toEqual({
      idToken: "id-2",
      accessToken: "a-2",
    });
    const stale = await first.catch((e: any) => e);
    expect(stale).toBeInstanceOf(GoogleOauthError);
    expect(stale.code).toBe("stale_flow");
    expect(mockedInvoke).toHaveBeenCalledWith("cancel_google_oauth", {
      flowId: "flow-1",
    });
  });

  it("cancelGoogleSignIn calls cancel_google_oauth with the flow id", async () => {
    mockedInvoke.mockResolvedValue(undefined as never);
    await cancelGoogleSignIn("flow-xyz");
    expect(mockedInvoke).toHaveBeenCalledWith("cancel_google_oauth", {
      flowId: "flow-xyz",
    });
  });

  it("never logs tokens", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockedInvoke.mockImplementation(
      outcomes("tokens", {
        tokens: { idToken: "SECRET_ID_TOKEN", accessToken: "SECRET_ACCESS" },
      }),
    );
    const pending = startGoogleSignIn().catch((e: any) => e);
    await advance(800);
    await pending;
    const printed = [...log.mock.calls, ...error.mock.calls, ...warn.mock.calls]
      .map((call) => call.join(" "))
      .join(" ");
    expect(printed).not.toContain("SECRET_ID_TOKEN");
    expect(printed).not.toContain("SECRET_ACCESS");
  });
});
