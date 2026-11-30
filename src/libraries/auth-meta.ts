import { getSecureItem, removeSecureItem, setSecureItem } from "./secure-store";

const AUTH_META_KEY = "jambite_auth_meta";

type PersistedAuthMeta = {
  mode: "authenticated" | "none";
  userId: string | null;
  /** Better Auth JWT, persisted so the app can call the web API offline. */
  sessionSecret: string | null;
};

const DEFAULT_AUTH_META: PersistedAuthMeta = {
  mode: "none",
  userId: null,
  sessionSecret: null,
};

function normalizeAuthMeta(value: unknown): PersistedAuthMeta {
  if (!value || typeof value !== "object") return DEFAULT_AUTH_META;
  const raw = value as Record<string, unknown>;
  const mode = raw.mode === "authenticated" ? "authenticated" : "none";
  const userId = raw.userId ? String(raw.userId) : null;
  const sessionSecret =
    typeof raw.sessionSecret === "string" && raw.sessionSecret.trim()
      ? raw.sessionSecret.trim()
      : null;
  return { mode, userId, sessionSecret };
}

export async function readAuthMeta(): Promise<PersistedAuthMeta> {
  try {
    const raw = await getSecureItem(AUTH_META_KEY);
    if (!raw) return DEFAULT_AUTH_META;
    return normalizeAuthMeta(JSON.parse(raw));
  } catch {
    // Fail closed: no readable meta means there is no authenticated session.
    // Never log the error — it can embed the session secret.
    return DEFAULT_AUTH_META;
  }
}

export async function writeAuthMeta(
  nextValue: PersistedAuthMeta,
): Promise<PersistedAuthMeta> {
  const normalized = normalizeAuthMeta(nextValue);
  await setSecureItem(AUTH_META_KEY, JSON.stringify(normalized));
  return normalized;
}

export async function clearAuthMeta(): Promise<void> {
  await removeSecureItem(AUTH_META_KEY);
}
