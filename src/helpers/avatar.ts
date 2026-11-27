const avatarCache = new Map<string, string | null>();

/**
 * Avatar URLs are opaque to the app (Google OAuth, Better Auth image, or a
 * local fallback). We cache the pass-through so repeated renders at the same
 * size do not recompute.
 */
export function getAvatarPreview(
  avatarUrl: string | null | undefined,
  width: number,
  height: number,
  quality = 80,
): string | null {
  if (!avatarUrl) return null;

  const cacheKey = `${avatarUrl}|${width}x${height}|${quality}`;
  if (avatarCache.has(cacheKey)) return avatarCache.get(cacheKey) ?? null;

  avatarCache.set(cacheKey, avatarUrl);
  return avatarUrl;
}
