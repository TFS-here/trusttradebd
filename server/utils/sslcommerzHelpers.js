/**
 * Normalizes customer/shipping fields and sanitizes gateway error messages
 * for SSLCommerz v4 session initialization.
 */

const formatCustomerName = (raw, fallback = 'User') => {
  const cleaned = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);
  return cleaned || fallback;
};

const formatCustomerEmail = (raw, fallback = 'user@example.com') => {
  const cleaned = String(raw || '').trim();
  return cleaned && cleaned.includes('@') ? cleaned : fallback;
};

const formatCustomerPhone = (raw, fallback = '01700000000') => {
  const cleaned = String(raw || '')
    .replace(/[^\d+]/g, '')
    .slice(0, 20);
  const digitCount = cleaned.replace(/\D/g, '').length;
  return digitCount >= 6 ? cleaned : fallback;
};

const formatPostcode = (raw, fallback = '1000') => {
  const cleaned = String(raw || '').trim().slice(0, 20);
  return cleaned || fallback;
};

const extractSafeGatewayReason = (apiResponse, storeId = '', storePasswd = '') => {
  let raw = '';
  if (typeof apiResponse?.failedreason === 'string' && apiResponse.failedreason.trim()) {
    raw = apiResponse.failedreason.trim();
  } else if (apiResponse instanceof Error && apiResponse.message) {
    raw = apiResponse.message.trim();
  } else if (typeof apiResponse?.status === 'string' && apiResponse.status !== 'SUCCESS') {
    raw = apiResponse.status.trim();
  }
  if (!raw) return '';

  let sanitized = raw;
  if (storeId) sanitized = sanitized.split(storeId).join('[store_id]');
  if (storePasswd) sanitized = sanitized.split(storePasswd).join('[redacted]');
  return sanitized.replace(/\s+/g, ' ').slice(0, 140);
};

module.exports = {
  formatCustomerName,
  formatCustomerEmail,
  formatCustomerPhone,
  formatPostcode,
  extractSafeGatewayReason,
};
