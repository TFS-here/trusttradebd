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

/**
 * Validates an image URL and applies Cloudinary auto-format/quality/width transforms
 * for lightweight card thumbnails when served from Cloudinary.
 */
export function getOptimizedImageUrl(raw: unknown, width = 500): string | null {
  const safe = getSafeImageUrl(raw);
  if (!safe) return null;

  try {
    const parsed = new URL(safe);
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') {
      return safe;
    }
    const marker = '/image/upload/';
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return safe;

    const rest = parsed.pathname.slice(idx + marker.length);
    // Avoid injecting if transforms already exist (e.g. w_..., f_..., q_... before version/publicId)
    const firstSegment = rest.split('/')[0] || '';
    if (firstSegment && !/^v\d+$/.test(firstSegment) && firstSegment.includes('_')) {
      return safe;
    }

    parsed.pathname = `${parsed.pathname.slice(0, idx + marker.length)}f_auto,q_auto,w_${width},c_limit/${rest}`;
    return parsed.toString();
  } catch {
    return safe;
  }
}
