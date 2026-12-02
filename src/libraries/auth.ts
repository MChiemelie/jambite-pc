import { invoke } from '@tauri-apps/api/core';
import { emailOTPClient, jwtClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { BETTER_AUTH_URL } from './config';
import { isTauriEnvironment } from './secure-store';

function inputToUrl(input: unknown): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  if (input && typeof input === 'object' && 'url' in input) {
    return String((input as { url: unknown }).url);
  }
  return String(input);
}

function headersToRecord(headers: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      out[key] = value;
    });
    return out;
  }
  if (Array.isArray(headers)) {
    for (const [key, value] of headers) out[key] = String(value);
    return out;
  }
  if (typeof headers === 'object') {
    for (const [key, value] of Object.entries(headers)) {
      out[key] = String(value);
    }
  }
  return out;
}

async function tauriAuthFetch(input: unknown, init?: any): Promise<Response> {
  const url = inputToUrl(input);
  const method = init?.method ?? 'GET';
  const headers = headersToRecord(init?.headers);

  let body: string | null = null;
  if (init?.body) {
    if (typeof init.body === 'string') body = init.body;
    else if (init.body instanceof URLSearchParams) body = init.body.toString();
    else if (typeof init.body === 'object') body = JSON.stringify(init.body);
  }

  const result = await invoke<{ status: number; headers: Record<string, string>; body: string }>('auth_fetch', { url, method, headers, body });

  return new Response(result.body, { status: result.status, headers: result.headers });
}

const customFetchImpl = isTauriEnvironment() ? tauriAuthFetch : (fetch as unknown as typeof tauriAuthFetch);

export const authClient = createAuthClient({
  baseURL: BETTER_AUTH_URL,
  plugins: [emailOTPClient(), jwtClient()],

  disableDefaultFetchPlugins: true,
  fetchOptions: { customFetchImpl }
} as any);

export async function getJwt(): Promise<string | null> {
  try {
    const { data, error } = await (authClient as any).token();
    if (error || !data?.token) return null;
    return data.token;
  } catch {
    return null;
  }
}

type SessionLookup = { status: 'authenticated'; user: Record<string, unknown> } | { status: 'anonymous' } | { status: 'unauthorized' } | { status: 'offline' };

function classifySessionFailure(error: any): SessionLookup {
  const code = error?.code ?? error?.status ?? error?.response?.status;
  const message = String(error?.message ?? '').toLowerCase();
  if (code === 401 || message.includes('unauthorized') || message.includes('missing scope')) {
    return { status: 'unauthorized' };
  }
  return { status: 'offline' };
}

export async function getSessionWithStatus(): Promise<SessionLookup> {
  try {
    const res = await (authClient as any).getSession();
    if (res?.error) return classifySessionFailure(res.error);
    const user = res?.data?.user;
    return user ? { status: 'authenticated', user: user as Record<string, unknown> } : { status: 'anonymous' };
  } catch (error) {
    return classifySessionFailure(error);
  }
}

export async function getSessionAccount(): Promise<Record<string, unknown> | null> {
  const result = await getSessionWithStatus();
  return result.status === 'authenticated' ? result.user : null;
}