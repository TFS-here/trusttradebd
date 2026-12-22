const crypto = require('crypto');
const env = require('../config/env');

const TOKEN_TTL_MS = 15 * 60 * 1000;
const INIT_RACE_TIMEOUT_MS = 3500;
const UNREACHABLE_CACHE_MS = 10 * 60 * 1000;
const NETWORK_ERR_CODES = new Set([
  'ETIMEDOUT',
  'ESOCKETTIMEDOUT',
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'UND_ERR_CONNECT_TIMEOUT',
  'DEMO_GATEWAY_TIMEOUT',
]);

let sandboxUnreachableUntil = 0;

/**
 * Derives a dedicated HMAC signing key for demo checkout tokens so tokens
 * cannot collide with user authentication JWTs.
 */
const getSigningKey = () =>
  crypto
    .createHmac('sha256', String(env.JWT_SECRET || 'fallback-dev-secret'))
    .update('trusttrade-demo-checkout-v1')
    .digest();

const toBase64Url = (bufOrStr) => Buffer.from(bufOrStr).toString('base64url');

const isDemoGatewayEnabled = () =>
  Boolean(env.SSLC.IS_SANDBOX && (env.SSLC.DEMO_MODE || env.SSLC.DEMO_FALLBACK));

const resetDemoGatewayCache = () => {
  sandboxUnreachableUntil = 0;
};

/**
 * Creates a short-lived HMAC-SHA256 signed token authorizing a single sandbox
 * demo checkout session for a pending wallet deposit or order.
 */
const createDemoCheckoutToken = ({
  kind,
  tran_id,
  userId,
  amount,
  orderId = '',
  title = '',
  customerName = '',
}) => {
  const payload = {
    v: 1,
    kind,
    tran_id: String(tran_id),
    userId: String(userId),
    amount: Number(amount),
    orderId: orderId ? String(orderId) : '',
    title: String(title || '').slice(0, 120),
    customerName: String(customerName || '').slice(0, 60),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
};

/**
 * Verifies signature, expiry, and structure of a demo checkout token.
 */
const verifyDemoCheckoutToken = (token) => {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningKey())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || parsed.v !== 1) return null;
    if (!['wallet', 'order'].includes(parsed.kind)) return null;
    if (typeof parsed.tran_id !== 'string' || !parsed.tran_id) return null;
    if (typeof parsed.userId !== 'string' || !parsed.userId) return null;
    if (!Number.isFinite(parsed.amount) || parsed.amount <= 0) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) return null;

    return parsed;
  } catch {
    return null;
  }
};

/**
 * Returns true when an SSLCommerz init result or thrown Error represents a
 * network/connectivity failure rather than rejected credentials or validation.
 */
const isGatewayNetworkError = (errOrRes) => {
  if (!errOrRes) return false;
  const code = String(errOrRes.code || errOrRes.errno || '').toUpperCase();
  if (NETWORK_ERR_CODES.has(code)) return true;

  const type = String(errOrRes.type || '').toLowerCase();
  if (type === 'system' || type === 'request-timeout') return true;

  const msg = String(errOrRes.message || '');
  return /\b(ETIMEDOUT|ESOCKETTIMEDOUT|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|EHOSTUNREACH|ENETUNREACH|network timeout|timed out)\b/i.test(
    msg
  );
};

const buildDemoCheckoutUrl = (effectiveApiUrl, demoContext) => {
  const token = createDemoCheckoutToken(demoContext);
  return `${String(effectiveApiUrl || '').replace(/\/+$/, '')}/api/payment/demo-checkout?token=${encodeURIComponent(token)}`;
};

/**
 * Initializes an SSLCommerz gateway session, seamlessly falling back to the
 * built-in Sandbox Demo Checkout when SSLCommerz sandbox is network-blocked
 * (or when SSLC_DEMO_MODE=true is configured for recruiter/portfolio demos).
 */
const initSslcommerzOrDemo = async ({ sslcz, sslData, effectiveApiUrl, demoContext }) => {
  const demoAllowed = isDemoGatewayEnabled();
  const hasCreds = Boolean(env.SSLC.STORE_ID && env.SSLC.STORE_PASSWD);

  if (env.SSLC.DEMO_MODE && env.SSLC.IS_SANDBOX) {
    return {
      GatewayPageURL: buildDemoCheckoutUrl(effectiveApiUrl, demoContext),
      isDemoGateway: true,
      apiResponse: null,
    };
  }

  if (demoAllowed && hasCreds && Date.now() < sandboxUnreachableUntil) {
    return {
      GatewayPageURL: buildDemoCheckoutUrl(effectiveApiUrl, demoContext),
      isDemoGateway: true,
      apiResponse: null,
    };
  }

  let timerId = null;
  let apiResponse = null;
  let thrownErr = null;

  try {
    if (demoAllowed) {
      const timeoutPromise = new Promise((_, reject) => {
        timerId = setTimeout(() => {
          const err = new Error('SSLCommerz sandbox gateway connection timed out.');
          err.code = 'DEMO_GATEWAY_TIMEOUT';
          reject(err);
        }, INIT_RACE_TIMEOUT_MS);
        if (typeof timerId.unref === 'function') timerId.unref();
      });
      apiResponse = await Promise.race([sslcz.init(sslData), timeoutPromise]);
    } else {
      apiResponse = await sslcz.init(sslData);
    }
  } catch (err) {
    thrownErr = err;
  } finally {
    if (timerId) clearTimeout(timerId);
  }

  if (apiResponse?.GatewayPageURL) {
    return {
      GatewayPageURL: apiResponse.GatewayPageURL,
      isDemoGateway: false,
      apiResponse,
    };
  }

  const failureSignal = thrownErr || apiResponse;
  if (demoAllowed && hasCreds && (isGatewayNetworkError(failureSignal) || failureSignal instanceof Error)) {
    sandboxUnreachableUntil = Date.now() + UNREACHABLE_CACHE_MS;
    console.warn(
      '[DemoGateway] SSLCommerz sandbox unreachable from server; routing to built-in demo checkout.',
      failureSignal?.code || failureSignal?.message || 'network failure'
    );
    return {
      GatewayPageURL: buildDemoCheckoutUrl(effectiveApiUrl, demoContext),
      isDemoGateway: true,
      apiResponse: failureSignal,
    };
  }

  if (thrownErr) {
    throw thrownErr;
  }

  return {
    GatewayPageURL: null,
    isDemoGateway: false,
    apiResponse,
  };
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatBdt = (amount) =>
  `৳${Number(amount || 0).toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const SHARED_STYLES = `
  :root {
    --canvas: #0D110F;
    --surface: #131A17;
    --surface-raised: #19221E;
    --border: #26332D;
    --ink: #EEF2F0;
    --ink-muted: #98A69F;
    --brand: #10B981;
    --brand-hover: #059669;
    --danger: #DC2626;
    --danger-soft: rgba(220, 38, 38, 0.14);
    --amber: #D97706;
    --amber-soft: rgba(217, 119, 6, 0.14);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh;
    background: var(--canvas);
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    line-height: 1.5;
  }
  .card {
    width: 100%;
    max-width: 440px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
  }
  .header {
    padding: 18px 20px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: var(--surface-raised);
  }
  .brand { font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
  .badge {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 3px 8px;
    border-radius: 6px;
    background: var(--amber-soft);
    color: #FBBF24;
    border: 1px solid rgba(251, 191, 36, 0.25);
    white-space: nowrap;
  }
  .body { padding: 20px; display: grid; gap: 16px; }
  .amount-box {
    background: var(--canvas);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 14px 16px;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
  }
  .label { font-size: 12px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: 0.04em; }
  .amount { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 24px; font-weight: 700; color: #34D399; }
  .meta { font-size: 13px; color: var(--ink-muted); display: grid; gap: 6px; }
  .meta-row { display: flex; justify-content: space-between; gap: 12px; }
  .meta-val { color: var(--ink); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; text-align: right; word-break: break-all; }
  .notice {
    font-size: 12.5px;
    color: var(--ink-muted);
    background: rgba(16, 185, 129, 0.08);
    border: 1px solid rgba(16, 185, 129, 0.22);
    border-radius: 8px;
    padding: 10px 12px;
  }
  .methods { display: grid; gap: 8px; }
  .method-option {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    background: var(--surface-raised);
    border: 1px solid var(--border);
    border-radius: 8px;
    cursor: pointer;
    font-size: 13.5px;
  }
  .method-option input { accent-color: var(--brand); }
  .actions { display: grid; gap: 10px; margin-top: 4px; }
  .btn {
    width: 100%;
    border: 1px solid transparent;
    border-radius: 8px;
    padding: 12px 16px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    text-align: center;
    text-decoration: none;
    display: inline-block;
  }
  .btn-primary { background: var(--brand); color: #052E1E; }
  .btn-primary:hover { background: var(--brand-hover); color: #FFFFFF; }
  .btn-danger { background: var(--danger-soft); color: #FCA5A5; border-color: rgba(220, 38, 38, 0.35); }
  .btn-ghost { background: transparent; color: var(--ink-muted); border-color: var(--border); }
`;

/**
 * Renders the zero-JS, CSP-compliant Sandbox Demo Payment Checkout page.
 */
const renderDemoCheckoutHtml = ({ kind, tranId, amount, title, customerName, token }) => {
  const safeKindLabel = kind === 'order' ? 'Escrow Order Payment' : 'Wallet Top-Up';
  const safeFormattedAmount = escapeHtml(formatBdt(amount));

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TrustTrade BD — Sandbox Demo Payment Gateway</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <main class="card">
    <div class="header">
      <div class="brand">TrustTrade Pay</div>
      <span class="badge">Sandbox Demo Gateway</span>
    </div>
    <form class="body" method="POST" action="/api/payment/demo-checkout/complete">
      <input type="hidden" name="token" value="${escapeHtml(token)}" />

      <div class="amount-box">
        <div>
          <div class="label">${escapeHtml(safeKindLabel)}</div>
          <div style="font-size:13.5px;margin-top:2px;">${escapeHtml(title || safeKindLabel)}</div>
        </div>
        <div class="amount">${safeFormattedAmount}</div>
      </div>

      <div class="meta">
        ${customerName ? `<div class="meta-row"><span>Account</span><span class="meta-val">${escapeHtml(customerName)}</span></div>` : ''}
        <div class="meta-row"><span>Transaction ID</span><span class="meta-val">${escapeHtml(tranId)}</span></div>
        <div class="meta-row"><span>Settlement</span><span class="meta-val">ACID Escrow Ledger</span></div>
      </div>

      <div class="notice">
        SSLCommerz sandbox (103.26.139.87) blocks outbound cloud serverless IPs, so this environment uses an interactive demo gateway backed by HMAC-signed sessions and MongoDB ACID transactions.
      </div>

      <div class="methods">
        <div class="label">Select Test Channel</div>
        <label class="method-option">
          <input type="radio" name="method" value="bKash Sandbox" checked />
          <span>bKash Mobile Wallet (Sandbox)</span>
        </label>
        <label class="method-option">
          <input type="radio" name="method" value="Nagad Sandbox" />
          <span>Nagad Digital Wallet (Sandbox)</span>
        </label>
        <label class="method-option">
          <input type="radio" name="method" value="VISA / MasterCard Test" />
          <span>VISA / MasterCard (Test Card)</span>
        </label>
      </div>

      <div class="actions">
        <button type="submit" name="action" value="success" class="btn btn-primary">
          Authorize Demo Payment (${safeFormattedAmount})
        </button>
        <button type="submit" name="action" value="fail" class="btn btn-danger">
          Simulate Payment Failure
        </button>
        <button type="submit" name="action" value="cancel" class="btn btn-ghost">
          Cancel &amp; Return
        </button>
      </div>
    </form>
  </main>
</body>
</html>`;
};

/**
 * Renders a clean CSP-safe status page when a demo checkout link is invalid,
 * expired, or already completed.
 */
const renderDemoStatusHtml = ({ title, message, backUrl, backLabel = 'Return to TrustTrade BD' }) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} — TrustTrade BD</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <main class="card">
    <div class="header">
      <div class="brand">TrustTrade Pay</div>
      <span class="badge">Sandbox Demo</span>
    </div>
    <div class="body">
      <h1 style="font-size:18px;font-weight:600;">${escapeHtml(title)}</h1>
      <p style="font-size:14px;color:var(--ink-muted);">${escapeHtml(message)}</p>
      <a href="${escapeHtml(backUrl)}" class="btn btn-primary">${escapeHtml(backLabel)}</a>
    </div>
  </main>
</body>
</html>`;

module.exports = {
  isDemoGatewayEnabled,
  resetDemoGatewayCache,
  createDemoCheckoutToken,
  verifyDemoCheckoutToken,
  isGatewayNetworkError,
  initSslcommerzOrDemo,
  renderDemoCheckoutHtml,
  renderDemoStatusHtml,
};
