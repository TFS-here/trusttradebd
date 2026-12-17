/**
 * Validates that an external media or link URL uses a safe http(s) protocol.
 * Blocks javascript:, data:, and malformed URLs before rendering in href/src.
 */
export const getSafeExternalUrl = (raw) => {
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
};

/**
 * Validates image URLs (allowing safe local paths or http(s) URLs).
 */
export const getSafeImageSrc = (raw, fallback = '/placeholder-product.jpg') => {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return getSafeExternalUrl(trimmed) || fallback;
};
