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

/**
 * Validates an image URL and adds Cloudinary auto-format/quality/width transforms
 * for lighter catalog thumbnails without modifying non-Cloudinary URLs.
 */
export const getOptimizedImageSrc = (raw, fallback = '/placeholder-product.jpg', width = 500) => {
  const safe = getSafeImageSrc(raw, fallback);
  if (!safe || safe === fallback || safe.startsWith('/')) return safe;

  try {
    const parsed = new URL(safe);
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') {
      return safe;
    }
    const marker = '/image/upload/';
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return safe;

    const rest = parsed.pathname.slice(idx + marker.length);
    const firstSegment = rest.split('/')[0] || '';
    if (firstSegment && !/^v\d+$/.test(firstSegment) && firstSegment.includes('_')) {
      return safe;
    }

    parsed.pathname = `${parsed.pathname.slice(0, idx + marker.length)}f_auto,q_auto,w_${width},c_limit/${rest}`;
    return parsed.toString();
  } catch {
    return safe;
  }
};
