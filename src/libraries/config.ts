/**
 * Single source of truth for runtime configuration.
 *
 * Values are read from Vite env (`VITE_*`) at build time. Public URLs default
 * to production so a missing `.env` still builds; override them for local dev.
 */
function readEnv(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed.replace(/\/+$/, "") : fallback;
}

/** Backend origin for every web API call (sync, user, leaderboard, AI, account). */
export const APP_URL = readEnv(
  import.meta.env.VITE_APP_URL,
  "https://jambite.app",
);

/** Portal where students buy tokens and generate activation codes. The app only links to it. */
export const ACTIVATE_URL = readEnv(
  import.meta.env.VITE_ACTIVATE_URL,
  "https://activate.jambite.app",
);

/** WhatsApp community used by the activation guide and the floating help button. */
export const WHATSAPP_URL =
  "https://chat.whatsapp.com/HoswIFgOeKC5RebsUQzvgj?s=sh&p=a&ilr=1";

/** Better Auth origin used by the auth client. */
export const BETTER_AUTH_URL = readEnv(
  import.meta.env.VITE_BETTER_AUTH_URL,
  APP_URL,
);

/**
 * Google *Desktop* OAuth client id. The desktop app completes Google's
 * loopback authorization itself (see `services/oauth.ts`), so it uses its own
 * public client rather than the web client secret.
 */
export const GOOGLE_CLIENT_ID = readEnv(
  import.meta.env.VITE_GOOGLE_CLIENT_ID,
  "",
);
