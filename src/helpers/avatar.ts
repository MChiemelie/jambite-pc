const avatarCache = new Map<string, string | null>();

export function getAvatarPreview(avatarUrl: string | null | undefined, width: number, height: number, quality = 80): string | null {
  if (!avatarUrl) return null;

  const cacheKey = `${avatarUrl}|${width}x${height}|${quality}`;
  if (avatarCache.has(cacheKey)) return avatarCache.get(cacheKey) ?? null;

  avatarCache.set(cacheKey, avatarUrl);
  return avatarUrl;
}