import { invoke } from "@tauri-apps/api/core";

/**
 * Thrown whenever the OS-backed secret store cannot be reached. There is
 * deliberately no browser fallback: failing closed is the only
 * safe behaviour for session material.
 */
export class SecureStorageUnavailableError extends Error {
  constructor(message = "Secure storage is unavailable.") {
    super(message);
    this.name = "SecureStorageUnavailableError";
  }
}

export function isTauriEnvironment(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function assertSecureStore(): void {
  if (!isTauriEnvironment()) {
    throw new SecureStorageUnavailableError();
  }
}

/**
 * Stores a secret. Rust encrypts the value before persisting it; the TS layer
 * only ever passes plaintext to the command and never decrypts on this side.
 */
export async function setSecureItem(key: string, value: string): Promise<void> {
  assertSecureStore();
  try {
    await invoke("secure_store_set", { key, value });
  } catch {
    // Never log the error — it may embed the value we just tried to store.
    throw new SecureStorageUnavailableError();
  }
}

/**
 * Retrieves a secret. Rust decrypts the stored blob and returns plaintext, or
 * null when the key is absent.
 */
export async function getSecureItem(key: string): Promise<string | null> {
  assertSecureStore();
  try {
    return await invoke<string | null>("secure_store_get", { key });
  } catch {
    throw new SecureStorageUnavailableError();
  }
}

/** Removes a secret from the OS-backed store. */
export async function removeSecureItem(key: string): Promise<void> {
  assertSecureStore();
  try {
    await invoke("secure_store_delete", { key });
  } catch {
    throw new SecureStorageUnavailableError();
  }
}
