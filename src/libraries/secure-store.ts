import { invoke } from "@tauri-apps/api/core";

const _SESSION_SECRET_KEY = "jambite_session_secret";

// In-memory fallback cache for web preview / test environments
const memoryStore = new Map<string, string>();

export function isTauriEnvironment(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Stores a key-value secret. In desktop Tauri mode, this persists to the
 * secure SQLite store on the device; in non-Tauri browser environments, it
 * falls back to memory/localStorage.
 */
export async function setSecureItem(key: string, value: string): Promise<void> {
  if (isTauriEnvironment()) {
    try {
      await invoke("store_secure_secret", { key, value });
      return;
    } catch (err) {
      console.warn(
        `[SecureStore] Failed to save '${key}' via Tauri invoke:`,
        err,
      );
    }
  }
  memoryStore.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

/**
 * Retrieves a key-value secret.
 */
export async function getSecureItem(key: string): Promise<string | null> {
  if (isTauriEnvironment()) {
    try {
      const secret = await invoke<string | null>("get_secure_secret", { key });
      if (secret) {
        return secret;
      }
    } catch (err) {
      console.warn(
        `[SecureStore] Failed to get '${key}' via Tauri invoke:`,
        err,
      );
    }
  }
  if (memoryStore.has(key)) {
    return memoryStore.get(key) ?? null;
  }
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Removes a key-value secret.
 */
export async function removeSecureItem(key: string): Promise<void> {
  if (isTauriEnvironment()) {
    try {
      await invoke("delete_secure_secret", { key });
    } catch (err) {
      console.warn(
        `[SecureStore] Failed to delete '${key}' via Tauri invoke:`,
        err,
      );
    }
  }
  memoryStore.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
