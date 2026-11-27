import { invoke } from "@tauri-apps/api/core";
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
 * The app runs a short-lived HTTP server on a random loopback port and sends
 * the system browser to Google's authorization endpoint with that port as the
 * redirect URI (RFC 8252). Google redirects back to the local server, which
 * exchanges the authorization code for an id token with PKCE — no client secret,
 * which is why a Google *Desktop* OAuth client is required. The TypeScript
 * layer then mints the Better Auth session with `signIn.social({ idToken })`.
 *
 * This replaces the old flow that depended on the Better Auth expo proxy and a
 * custom-scheme deep link.
 */

const AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const SCOPES = "openid email profile";
const POLL_INTERVAL_MS = 750;
const TIMEOUT_MS = 3 * 60 * 1000;

interface AuthorizationUrlOptions {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}

interface OAuthOutcome {
  status: string;
  idToken?: string;
  accessToken?: string;
  error?: string;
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

async function stopServer(): Promise<void> {
  try {
    await invoke("stop_google_oauth");
  } catch {
    // Already gone — nothing to stop.
  }
}

/** Resolves once the loopback server reports Google's response. */
async function waitForOutcome(): Promise<{
  idToken: string;
  accessToken: string;
}> {
  const deadline = Date.now() + TIMEOUT_MS;

  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);

    const outcome = await invoke<OAuthOutcome | null>("google_oauth_outcome");
    if (outcome?.status === "tokens" && outcome.idToken) {
      await stopServer();
      return {
        idToken: outcome.idToken,
        accessToken: outcome.accessToken ?? "",
      };
    }
    if (outcome?.status === "error") {
      await stopServer();
      throw new Error(outcome.error ?? "Google sign-in failed.");
    }
  }

  await stopServer();
  throw new Error("Google sign-in timed out. Please try again.");
}

/**
 * Opens Google sign-in in the system browser and resolves with the tokens the
 * local server obtained. Throws when the user backs out or the flow fails.
 */
export async function startGoogleSignIn(): Promise<{
  idToken: string;
  accessToken: string;
}> {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error("Google sign-in is not set up on this device yet.");
  }
  if (!isTauriEnvironment()) {
    throw new Error("Google sign-in needs the Jambite desktop app.");
  }

  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const state = generateOAuthState();

  const redirectUri = await invoke<string>("start_google_oauth", {
    clientId: GOOGLE_CLIENT_ID,
    codeVerifier,
    oauthState: state,
  });

  await invoke("open_url", {
    url: buildAuthorizationUrl({
      clientId: GOOGLE_CLIENT_ID,
      redirectUri,
      state,
      codeChallenge,
    }),
  });

  return waitForOutcome();
}
