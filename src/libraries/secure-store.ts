import { invoke } from '@tauri-apps/api/core';

export class SecureStorageUnavailableError extends Error {
  constructor(message = 'Secure storage is unavailable.') {
    super(message);
    this.name = 'SecureStorageUnavailableError';
  }
}

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function assertSecureStore(): void {
  if (!isTauriEnvironment()) {
    throw new SecureStorageUnavailableError();
  }
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  assertSecureStore();
  try {
    await invoke('secure_store_set', { key, value });
  } catch {
    throw new SecureStorageUnavailableError();
  }
}

export async function getSecureItem(key: string): Promise<string | null> {
  assertSecureStore();
  try {
    return await invoke<string | null>('secure_store_get', { key });
  } catch {
    throw new SecureStorageUnavailableError();
  }
}

export async function removeSecureItem(key: string): Promise<void> {
  assertSecureStore();
  try {
    await invoke('secure_store_delete', { key });
  } catch {
    throw new SecureStorageUnavailableError();
  }
}