import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateEnv } from '@/libraries/env';

const validEnv = { VITE_APP_URL: 'https://jambite.app', VITE_BETTER_AUTH_URL: 'https://jambite.app', VITE_ACTIVATE_URL: 'https://activate.jambite.app', VITE_GOOGLE_CLIENT_ID: 'desktop-client.apps.googleusercontent.com' };

function stubValidEnv() {
  for (const [name, value] of Object.entries(validEnv)) {
    vi.stubEnv(name, value);
  }
}

afterEach(() => vi.unstubAllEnvs());

describe('startup env validation', () => {
  it('accepts the four public variables', () => {
    stubValidEnv();
    expect(validateEnv()).toBeNull();
  });

  it('reports missing or invalid names in one message', () => {
    stubValidEnv();
    vi.stubEnv('VITE_APP_URL', 'not-a-url');
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    const error = validateEnv();
    expect(error).toContain('VITE_APP_URL');
    expect(error).toContain('VITE_GOOGLE_CLIENT_ID');
  });
});