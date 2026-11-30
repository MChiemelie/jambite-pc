import { invoke } from "@tauri-apps/api/core";
import {
  AUTH_SERVER_FAILED,
  GOOGLE_CANCELLED,
  GOOGLE_FAILED,
  GOOGLE_TIMEOUT,
} from "@/helpers/auth-copy";
import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateOAuthState,
} from "@/helpers/pkce";
import { GOOGLE_CLIENT_ID } from "@/libraries/config";
import { isTauriEnvironment } from "@/libraries/secure-store";

/**
 * Google sign-in for the desktop app.
 *
 * The system browser completes Google's authorization-code flow with PKCE;
 * the loopback receiver exchanges the code and returns tokens. TypeScript
 * never sees a client secret and never logs the tokens it receives.
 */

const AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const SCOPES = "openid email profile";
const POLL_INTERVAL_MS = 750;
/** The UI copy is unchanged; only the actual wait is lengthened. */
export const GOOGLE_AUTH_TIMEOUT_MS = 120_000;

type GoogleFailureCode =
  | "config"
  | "unsupported"
  | "failed"
  | "cancelled"
  | "timeout"
  | "state_mismatch"
  | "stale_code"
  | "stale_flow"
  | "server";

/** Base class for every typed Google sign-in failure. */
class GoogleFlowError extends Error {
  readonly code: GoogleFailureCode;
  readonly cause?: unknown;

  constructor(code: GoogleFailureCode, message: string, cause?: unknown) {
    super(message);
    this.name = "GoogleFlowError";
    this.code = code;
    this.cause = cause;
  }
}

/** Google/browser or the PKCE token exchange failed. */
export class GoogleOauthError extends GoogleFlowError {
  constructor(code: GoogleFailureCode = "failed", cause?: unknown) {
    super(code, GOOGLE_FAILED, cause);
    this.name = "GoogleOauthError";
  }
}

/** The user backed out of the system-browser flow. */
export class GoogleCancelledError extends GoogleOauthError {
  constructor() {
    super("cancelled");
    this.message = GOOGLE_CANCELLED;
    this.name = "GoogleCancelledError";
  }
}

/** The loopback flow did not finish before the deadline. */
export class GoogleTimeoutError extends GoogleOauthError {
  constructor() {
    super("timeout");
    this.message = GOOGLE_TIMEOUT;
    this.name = "GoogleTimeoutError";
  }
}

/** Better Auth (or the web server) rejected the exchanged id token. */
export class AuthServerError extends GoogleFlowError {
  constructor(cause?: unknown) {
    super("server", AUTH_SERVER_FAILED, cause);
    this.name = "AuthServerError";
  }
}

interface AuthorizationUrlOptions {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}

interface OAuthOutcome {
  /** pending | tokens | cancelled | google_or_token_exchange_failed | better_auth_or_server_failed */
  status: string;
  /** New Rust shape: tokens are nested. */
  tokens?: { idToken?: string; accessToken?: string } | null;
  /** Legacy shape kept for compatibility with older receivers. */
  idToken?: string;
  accessToken?: string;
  error?: string;
}

/** Shape returned by the Rust `start_google_oauth` command. */
interface GoogleOAuthStart {
  flowId: string;
  port: number;
  url: string;
}

interface GoogleTokens {
  idToken: string;
  accessToken: string;
}

function buildAuthorizationUrl({
  clientId,
  redirectUri,
  state,
  codeChallenge,
}: AuthorizationUrlOptions): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    access_type: "online",
  });
  return `${AUTHORIZATION_ENDPOINT}?${params.toString()}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let activeFlowId: string | null = null;
let activeRequestId = 0;

type StartFallback = GoogleOAuthStart & {
  state: string;
  codeChallenge: string;
};

function normalizeStart(
  result: GoogleOAuthStart | string | null | undefined,
  fallback: StartFallback,
): GoogleOAuthStart {
  if (!result) return fallback;
  if (typeof result === "string") {
    return {
      ...fallback,
      url: buildAuthorizationUrlFromRedirect(result, fallback),
    };
  }
  return {
    flowId: String(result.flowId ?? fallback.flowId),
    port: Number(result.port ?? fallback.port),
    url: String(result.url ?? buildAuthorizationUrlFromRedirect("", fallback)),
  };
}

function buildAuthorizationUrlFromRedirect(
  redirectUri: string,
  fallback: StartFallback,
): string {
  // Compatibility path for a receiver that only returns its redirect URI.
  if (/:\d+$/.test(redirectUri)) {
    return buildAuthorizationUrl({
      clientId: GOOGLE_CLIENT_ID,
      redirectUri,
      state: fallback.state,
      codeChallenge: fallback.codeChallenge,
    });
  }
  return fallback.url;
}

function mapOutcomeError(reason?: string): GoogleFlowError {
  const code = (reason ?? "").toLowerCase();
  if (/state[_-]?mismatch/.test(code)) {
    return new GoogleOauthError("state_mismatch");
  }
  if (/(stale|expired|already[_-]?used|invalid[_-]?grant)/.test(code)) {
    return new GoogleOauthError("stale_code");
  }
  if (/(cancel|dismiss|denied)/.test(code)) return new GoogleCancelledError();
  if (/server/.test(code)) return new AuthServerError();
  return new GoogleOauthError("failed");
}

async function finishFlow(flowId: string): Promise<void> {
  try {
    await invoke("cancel_google_oauth", { flowId });
  } catch {
    // The flow may already be gone — cleanup is best-effort.
  }
}

/**
 * Cancels a running Google flow. Safe to call more than once; any waiter for
 * this flow is invalidated so a late outcome can never complete a sign-in.
 */
export async function cancelGoogleSignIn(flowId: string): Promise<void> {
  activeRequestId += 1;
  if (activeFlowId === flowId) activeFlowId = null;
  await finishFlow(flowId);
}

/** Resolves once the loopback server reports Google's response. */
async function waitForOutcome(
  flowId: string,
  requestId: number,
): Promise<GoogleTokens> {
  const deadline = Date.now() + GOOGLE_AUTH_TIMEOUT_MS;

  while (requestId === activeRequestId && Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);
    if (requestId !== activeRequestId) {
      throw new GoogleOauthError("stale_flow");
    }

    const outcome = await invoke<OAuthOutcome | null>("google_oauth_outcome", {
      flowId,
    });
    if (requestId !== activeRequestId) {
      throw new GoogleOauthError("stale_flow");
    }
    if (!outcome) continue;

    const status = (outcome.status ?? "").toLowerCase();
    if (status === "pending") continue;

    if (status === "cancelled") {
      await finishFlow(flowId);
      throw new GoogleCancelledError();
    }
    if (status === "better_auth_or_server_failed") {
      await finishFlow(flowId);
      throw new AuthServerError();
    }

    const tokens = outcome.tokens ?? outcome;
    if (tokens?.idToken) {
      await finishFlow(flowId);
      return {
        idToken: tokens.idToken,
        accessToken: tokens.accessToken ?? "",
      };
    }

    // "error" (legacy) and "google_or_token_exchange_failed" both mean the
    // browser/PKCExchange side failed, never a Better Auth session failure.
    await finishFlow(flowId);
    throw mapOutcomeError(outcome.error ?? status);
  }

  await finishFlow(flowId);
  if (requestId !== activeRequestId) {
    throw new GoogleOauthError("stale_flow");
  }
  throw new GoogleTimeoutError();
}

/**
 * Opens Google sign-in in the system browser and resolves with the tokens the
 * local server obtained. Throws a typed GoogleFlowError on cancel/timeout and
 * an AuthServerError when Better Auth cannot mint a session from the token.
 */
export async function startGoogleSignIn(): Promise<GoogleTokens> {
  if (!GOOGLE_CLIENT_ID) {
    throw new GoogleOauthError(
      "config",
      "Google sign-in is not set up on this device yet.",
    );
  }
  if (!isTauriEnvironment()) {
    throw new GoogleOauthError(
      "unsupported",
      "Google sign-in needs the Jambite desktop app.",
    );
  }

  // A new attempt supersedes any previous one — no stale outcome may win.
  const requestId = ++activeRequestId;
  if (activeFlowId) {
    const previous = activeFlowId;
    activeFlowId = null;
    await finishFlow(previous);
  }

  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const state = generateOAuthState();

  const started = await invoke<GoogleOAuthStart | string>(
    "start_google_oauth",
    {
      clientId: GOOGLE_CLIENT_ID,
      codeVerifier,
      oauthState: state,
    },
  );

  const fallback: GoogleOAuthStart & {
    state: string;
    codeChallenge: string;
  } = {
    flowId: state,
    port: 0,
    url: buildAuthorizationUrl({
      clientId: GOOGLE_CLIENT_ID,
      redirectUri: `http://127.0.0.1:0`,
      state,
      codeChallenge,
    }),
    state,
    codeChallenge,
  };
  const flow = normalizeStart(started, fallback);
  activeFlowId = flow.flowId;

  await invoke("open_url", { url: flow.url });

  try {
    return await waitForOutcome(flow.flowId, requestId);
  } finally {
    if (activeFlowId === flow.flowId) activeFlowId = null;
  }
}
