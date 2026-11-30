import { getJwt } from "./auth";
import { APP_URL } from "./config";

const WEB_API_URL = APP_URL;

interface SyncPullResult {
  practices: Record<string, unknown>[];
  performances: Record<string, unknown>[];
}

interface ActivationVerifyResult {
  valid: boolean;
  requiresReactivation?: boolean;
  reason?: string;
  expiresAt?: string | null;
  networkError?: boolean;
  errorMessage?: string;
}

async function authHeaders(): Promise<Record<string, string>> {
  const jwt = await getJwt();
  return {
    "Content-Type": "application/json",
    ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
  };
}

async function request(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = await authHeaders();
  const merged: RequestInit = {
    ...init,
    headers: {
      ...((init.headers as Record<string, string> | undefined) ?? {}),
      ...headers,
    },
  };
  return fetch(`${WEB_API_URL}${path}`, merged);
}

/** Read the signed-in user's own profile row (web API, JWT-scoped). */
export async function getUserProfile(): Promise<Record<
  string,
  unknown
> | null> {
  try {
    const res = await request("/api/user/profile");
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Push profile fields to the web API. Server whitelists the allowed keys. */
export async function updateUserProfile(
  updates: Record<string, unknown>,
): Promise<boolean> {
  try {
    const res = await request("/api/user/update", {
      method: "POST",
      body: JSON.stringify(updates),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Pull practices/performances changed since the given ISO timestamp. */
export async function syncPull(
  since?: string | null,
): Promise<SyncPullResult | null> {
  try {
    const res = await request("/api/sync/pull", {
      method: "POST",
      body: JSON.stringify({ since: since ?? null }),
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json) return null;
    return {
      practices: Array.isArray(json.practices) ? json.practices : [],
      performances: Array.isArray(json.performances) ? json.performances : [],
    };
  } catch {
    return null;
  }
}

interface SyncPushParams {
  practice: Record<string, unknown>;
  performances: Record<string, unknown>[];
}

/** Push one practice + its performances as an idempotent upsert. */
export async function syncPush(params: SyncPushParams): Promise<boolean> {
  try {
    const res = await request("/api/sync/push", {
      method: "POST",
      body: JSON.stringify({
        practice: params.practice,
        performances: params.performances,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Public leaderboard (top 10, no auth). */
export async function getLeaderboard<T>(): Promise<T[]> {
  const res = await request("/api/leaderboard");
  if (!res.ok) throw new Error("Could not load the leaderboard.");
  const { entries } = await res.json();
  return Array.isArray(entries) ? (entries as T[]) : [];
}

/** Delete the account on the server. Requires a Bearer JWT. */
export async function deleteAccount(): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const jwt = await getJwt();
    const res = await fetch(`${WEB_API_URL}/api/account/delete`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
      },
    });
    const body = await res.json().catch(() => ({}) as any);
    if (!res.ok || !body?.success) {
      return {
        ok: false,
        error: body?.error || `Delete failed (${res.status})`,
      };
    }
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: error?.message || "Delete failed" };
  }
}

interface AiReviewResult {
  content?: string;
  error?: string;
  status: number;
}

/** POST a practice AI review. `X-Device-Product-Id` unlocks the device path. */
export async function requestAiReview(
  messages: unknown[],
  deviceProductId?: string | null,
): Promise<AiReviewResult> {
  const jwt = await getJwt();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
  };
  if (deviceProductId) headers["X-Device-Product-Id"] = deviceProductId;

  try {
    const res = await fetch(`${WEB_API_URL}/api/ai`, {
      method: "POST",
      headers,
      body: JSON.stringify({ messages }),
    });
    const json = await res.json().catch(() => ({}) as any);
    if (!res.ok) {
      return {
        status: res.status,
        error:
          res.status === 401
            ? "Session expired. Please sign out and sign in again."
            : json?.error || `AI service returned ${res.status}`,
      };
    }
    return { status: res.status, content: json?.content || "No response" };
  } catch (error: any) {
    return { status: 0, error: error?.message || "Something went wrong" };
  }
}

/**
 * Verify an activation code against the web app. Requires a Bearer JWT, so the
 * user must be signed in — activation gates the Practice page, not the app.
 */
export async function verifyActivationCode(
  productId: string,
  code: string,
  appVersion?: string,
  majorVersion?: number,
): Promise<ActivationVerifyResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await request("/api/activate/verify", {
      method: "POST",
      body: JSON.stringify({ productId, code, appVersion, majorVersion }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        valid: false,
        networkError: response.status >= 500,
        errorMessage:
          response.status === 401
            ? "Your session expired. Sign in again and retry."
            : response.status === 429
              ? "Too many attempts. Wait a minute and try again."
              : `Server error (${response.status}). Please try again.`,
      };
    }

    const result = await response.json();
    const reason =
      typeof result.reason === "string" && result.reason.length > 0
        ? result.reason
        : undefined;

    if (result.requiresReactivation) {
      return {
        valid: false,
        requiresReactivation: true,
        reason,
        errorMessage: reason,
      };
    }
    if (result.valid !== true) {
      return {
        valid: false,
        reason,
        errorMessage:
          reason ??
          "That code doesn't match this Product ID. Check the ID and try again.",
      };
    }

    return { valid: true, expiresAt: result.expiresAt ?? null };
  } catch (error: any) {
    const isAbort = error?.name === "AbortError";
    return {
      valid: false,
      networkError: true,
      errorMessage: isAbort
        ? "Activation server timed out. Please check your connection and try again."
        : "Could not reach activation server. Please check your internet connection and try again.",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
