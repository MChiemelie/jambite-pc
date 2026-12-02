function readEnv(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed.replace(/\/+$/, '') : fallback;
}

export const APP_URL = readEnv(import.meta.env.VITE_APP_URL, 'https://jambite.app');

export const ACTIVATE_URL = readEnv(import.meta.env.VITE_ACTIVATE_URL, 'https://activate.jambite.app');

export const WHATSAPP_URL = 'https://chat.whatsapp.com/HoswIFgOeKC5RebsUQzvgj?s=sh&p=a&ilr=1';

export const BETTER_AUTH_URL = readEnv(import.meta.env.VITE_BETTER_AUTH_URL, APP_URL);

export const GOOGLE_CLIENT_ID = readEnv(import.meta.env.VITE_GOOGLE_CLIENT_ID, '');