const env = require('../config/env');
const ApiError = require('./apiError');

const PLACEHOLDER_CLOUD_NAMES = new Set(['', 'your_cloudinary_cloud_name']);

/**
 * Returns the canonical primary frontend URL (safe against comma-separated CORS lists).
 */
function getTrustedPrimaryClientUrl() {
  const first = String(env.CLIENT_URL || '')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  return first && first !== '*' ? first : 'http://localhost:3000';
}

/**
 * Restricts optional callbackBaseUrl so callers cannot hijack payment gateway
 * IPN/redirect callbacks toward external origins in production.
 */
function resolveSafeApiCallbackUrl(callbackBaseUrl) {
  const defaultBase = String(env.API_URL || '').trim().replace(/\/+$/, '');
  if (!callbackBaseUrl) return defaultBase;
  if (typeof callbackBaseUrl !== 'string') {
    throw ApiError.badRequest('Invalid callbackBaseUrl.');
  }

  let parsed;
  try {
    parsed = new URL(callbackBaseUrl);
  } catch {
    throw ApiError.badRequest('Invalid callbackBaseUrl.');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw ApiError.badRequest('Invalid callbackBaseUrl protocol.');
  }

  let configuredOrigin = '';
  try {
    configuredOrigin = new URL(defaultBase).origin;
  } catch {
    configuredOrigin = '';
  }

  if (configuredOrigin && parsed.origin === configuredOrigin) {
    return parsed.origin;
  }

  if (env.NODE_ENV !== 'production') {
    const host = parsed.hostname.toLowerCase();
    const isLocalOrLan =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host);
    if (isLocalOrLan) {
      return parsed.origin;
    }
  }

  throw ApiError.badRequest('Untrusted callbackBaseUrl.');
}

/**
 * Validates that a URL is a clean external HTTPS (or optionally HTTP in dev) URL.
 * Rejects javascript:, data:, vbscript:, control characters, and oversized strings.
 */
function isSafeHttpsUrl(raw, { requireHttps = true } = {}) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    const allowedProtocols = requireHttps ? ['https:'] : ['https:', 'http:'];
    return allowedProtocols.includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validates that a user-submitted upload URL points strictly to Cloudinary HTTPS.
 */
function isSafeCloudinaryUrl(raw) {
  if (!isSafeHttpsUrl(raw, { requireHttps: true })) return false;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') {
      return false;
    }
    const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
    if (env.NODE_ENV === 'production' && cloudName && !PLACEHOLDER_CLOUD_NAMES.has(cloudName)) {
      return parsed.pathname.startsWith(`/${cloudName}/`);
    }
    return /^\/[A-Za-z0-9_-]+\//.test(parsed.pathname);
  } catch {
    return false;
  }
}

module.exports = {
  getTrustedPrimaryClientUrl,
  resolveSafeApiCallbackUrl,
  isSafeHttpsUrl,
  isSafeCloudinaryUrl,
};
