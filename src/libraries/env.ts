import { z } from 'zod';

const envSchema = z.object({ VITE_APP_URL: z.url({ protocol: /^https?$/ }), VITE_BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }), VITE_ACTIVATE_URL: z.url({ protocol: /^https?$/ }), VITE_GOOGLE_CLIENT_ID: z.string().min(1) });

export function validateEnv(): string | null {
  const result = envSchema.safeParse({ VITE_APP_URL: import.meta.env.VITE_APP_URL, VITE_BETTER_AUTH_URL: import.meta.env.VITE_BETTER_AUTH_URL, VITE_ACTIVATE_URL: import.meta.env.VITE_ACTIVATE_URL, VITE_GOOGLE_CLIENT_ID: import.meta.env.VITE_GOOGLE_CLIENT_ID });
  if (result.success) return null;

  const names = result.error.issues
    .map((issue) => issue.path.join('.'))
    .filter(Boolean)
    .join(', ');
  return `Jambite could not start. Check ${names} in .env (see .env.example).`;
}