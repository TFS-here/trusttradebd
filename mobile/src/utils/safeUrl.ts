/**
 * Validates that an external media or link URL uses a safe http(s) protocol.
 * Blocks javascript:, data:, file:, and malformed URLs before rendering.
 */
export function getSafeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Validates remote image URLs for React Native <Image source={{ uri }} />.
 */
export function getSafeImageUrl(raw: unknown): string | null {
  return getSafeExternalUrl(raw);
}
