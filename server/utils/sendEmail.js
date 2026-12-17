const nodemailer = require('nodemailer');

// ── Vault & Ledger Email Theme Tokens ─────────────────────────────
const THEME = {
  canvas: '#0D110F',
  surface: '#141A17',
  surfaceRaised: '#1B2320',
  border: '#324039',
  borderHairline: '#26302C',
  inkPrimary: '#EDEFEC',
  inkSecondary: '#9FAFA6',
  inkTertiary: '#7E8E85',
  brand400: '#2F9474',
  brand500: '#1F7A5C',
  seal: '#C9A05B',
};

const FONT_SANS = "'DM Sans','Segoe UI',Arial,sans-serif";
const FONT_MONO = "'IBM Plex Mono','SFMono-Regular',Consolas,'Courier New',monospace";

function escapeHtml(value) {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUrl(url) {
  const raw = String(url || '').trim();
  if (/^(https?:\/\/|\/)/i.test(raw)) return escapeHtml(raw);
  return '#';
}

function fmtTaka(amount) {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  return `&#2547;${safe.toLocaleString('en-BD')}`;
}

// ── Transporter factory ───────────────────────────────────────────
/**
 * Returns a Nodemailer transporter.
 * - Production / staging: uses real SMTP credentials from .env
 * - Development (no EMAIL_USER set): auto-creates an Ethereal test account
 *   and prints the preview URL to the console — no real email sent.
 */
const createTransporter = async () => {
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    // Real SMTP (Gmail, Brevo, SendGrid SMTP, etc.)
    return nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT || '587', 10),
      secure: process.env.EMAIL_SECURE === 'true', // true for port 465
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }

  // Ethereal fallback — auto-creates a disposable test account
  const testAccount = await nodemailer.createTestAccount();
  console.log('\n[Ethereal] No EMAIL_USER set — using fake SMTP for email preview.');
  console.log(`    User: ${testAccount.user} | Pass: ${testAccount.pass}\n`);

  return nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
};

// ── Shared Vault & Ledger Email Layout ────────────────────────────
function renderEmailLayout({ title, heading, bodyHtml, footerNote }) {
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${THEME.canvas};color:${THEME.inkPrimary};font-family:${FONT_SANS};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${THEME.canvas};padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="540" cellpadding="0" cellspacing="0" style="width:100%;max-width:540px;background-color:${THEME.surface};border:1px solid ${THEME.border};border-radius:8px;overflow:hidden;">
          <!-- Top emerald ledger bar -->
          <tr>
            <td style="height:3px;background-color:${THEME.brand500};font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Header -->
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid ${THEME.borderHairline};background-color:${THEME.surface};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td valign="middle" style="padding-right:12px;">
                          <div style="width:32px;height:32px;line-height:32px;text-align:center;background-color:${THEME.surfaceRaised};border:1px solid ${THEME.border};border-radius:6px;font-family:${FONT_SANS};font-size:15px;font-weight:700;letter-spacing:-0.5px;">
                            <span style="color:${THEME.brand400};">T</span><span style="color:${THEME.seal};">T</span>
                          </div>
                        </td>
                        <td valign="middle">
                          <div style="color:${THEME.inkPrimary};font-size:17px;font-weight:600;line-height:1.25;letter-spacing:-0.01em;">
                            TrustTrade BD
                          </div>
                          <div style="color:${THEME.inkTertiary};font-size:12px;line-height:1.35;margin-top:2px;">
                            Escrow-protected peer marketplace
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;color:${THEME.inkPrimary};font-size:21px;font-weight:600;line-height:1.3;letter-spacing:-0.01em;">
                ${escapeHtml(heading)}
              </h1>
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px;border-top:1px solid ${THEME.borderHairline};background-color:${THEME.surfaceRaised};">
              ${footerNote ? `<p style="margin:0 0 8px;color:${THEME.inkTertiary};font-size:12px;line-height:1.5;">${escapeHtml(footerNote)}</p>` : ''}
              <p style="margin:0;color:${THEME.inkTertiary};font-size:12px;line-height:1.5;">
                &copy; ${year} TrustTrade BD &middot; Secure P2P Escrow Marketplace
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderOtpEmail({ title, heading, greetingHtml, codeLabel, otp, expiryMinutes, accentColor, footerNote }) {
  const safeOtp = escapeHtml(otp);
  const bodyHtml = `
    <p style="margin:0 0 24px;color:${THEME.inkSecondary};font-size:15px;line-height:1.6;">
      ${greetingHtml}
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${THEME.surfaceRaised};border:1px solid ${THEME.border};border-left:3px solid ${accentColor};border-radius:6px;margin-bottom:22px;">
      <tr>
        <td style="padding:22px 24px;text-align:center;">
          <p style="margin:0 0 8px;color:${THEME.inkSecondary};font-size:13px;font-weight:500;">
            ${escapeHtml(codeLabel)}
          </p>
          <div style="font-family:${FONT_MONO};font-size:34px;font-weight:700;letter-spacing:8px;color:${accentColor};line-height:1.2;">
            ${safeOtp}
          </div>
          <p style="margin:10px 0 0;color:${THEME.seal};font-size:12px;font-weight:500;">
            Expires in ${expiryMinutes} minutes
          </p>
        </td>
      </tr>
    </table>

    <p style="margin:0;color:${THEME.inkTertiary};font-size:13px;line-height:1.55;">
      Never share this code with anyone. TrustTrade BD support will never ask for your verification code.
    </p>
  `;

  return renderEmailLayout({ title, heading, bodyHtml, footerNote });
}

// ── HTML email templates ──────────────────────────────────────────
const buildOtpHtml = (otp, name) =>
  renderOtpEmail({
    title: 'Verify your TrustTrade BD email',
    heading: 'Verify your email address',
    greetingHtml: `Hi <strong style="color:${THEME.inkPrimary};">${escapeHtml(name)}</strong>, thanks for joining TrustTrade BD. Enter the verification code below to activate your account.`,
    codeLabel: 'Verification code',
    otp,
    expiryMinutes: 10,
    accentColor: THEME.brand400,
    footerNote: "Didn't request this verification? You can safely ignore this email.",
  });

const buildResetPasswordHtml = (otp, name) =>
  renderOtpEmail({
    title: 'Reset your TrustTrade BD password',
    heading: 'Reset your password',
    greetingHtml: `Hi <strong style="color:${THEME.inkPrimary};">${escapeHtml(name)}</strong>, we received a request to reset the password for your TrustTrade BD account. Use the code below to continue.`,
    codeLabel: 'Password reset code',
    otp,
    expiryMinutes: 15,
    accentColor: THEME.seal,
    footerNote: "Didn't request a password reset? You can safely ignore this email and your password will remain unchanged.",
  });

function formatOrderSummary(order = {}, { statusColor = THEME.seal, totalLabel = 'Total held in escrow' } = {}) {
  const orderId = order?._id ? String(order._id) : '';
  const orderShort = orderId ? escapeHtml(orderId.slice(-8).toUpperCase()) : 'UNKNOWN';
  const total = Number(order?.totalAmount || 0);
  const escrowStatus = escapeHtml(order?.escrowStatus || 'LOCKED');
  const items = Array.isArray(order?.items) ? order.items : [];

  const itemRows = items
    .map((item) => {
      const qty = Number(item?.quantity || 1);
      const lineTotal = Number(item?.price || 0) * qty;
      return `
        <tr>
          <td style="padding:10px 14px;border-top:1px solid ${THEME.borderHairline};color:${THEME.inkPrimary};font-size:14px;line-height:1.45;">
            <span style="font-family:${FONT_MONO};color:${THEME.inkSecondary};">${qty}&times;</span> ${escapeHtml(item?.title || 'Product')}
          </td>
          <td align="right" style="padding:10px 14px;border-top:1px solid ${THEME.borderHairline};font-family:${FONT_MONO};color:${THEME.inkPrimary};font-size:14px;white-space:nowrap;">
            ${fmtTaka(lineTotal)}
          </td>
        </tr>`;
    })
    .join('');

  const summaryHtml = `
    <!-- Key order ledger metrics -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${THEME.surfaceRaised};border:1px solid ${THEME.borderHairline};border-radius:6px;margin-bottom:20px;">
      <tr>
        <td style="padding:14px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="padding:4px 0;color:${THEME.inkSecondary};font-size:13px;">Order ID</td>
              <td align="right" style="padding:4px 0;font-family:${FONT_MONO};color:${THEME.inkPrimary};font-size:13px;font-weight:600;">#${orderShort}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:${THEME.inkSecondary};font-size:13px;">Escrow status</td>
              <td align="right" style="padding:4px 0;font-family:${FONT_MONO};color:${statusColor};font-size:13px;font-weight:600;">${escrowStatus}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:${THEME.inkSecondary};font-size:13px;">${escapeHtml(totalLabel)}</td>
              <td align="right" style="padding:4px 0;font-family:${FONT_MONO};color:${THEME.brand400};font-size:14px;font-weight:600;">${fmtTaka(total)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- Order items table -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${THEME.borderHairline};border-radius:6px;overflow:hidden;margin-bottom:20px;">
      <tr>
        <td style="padding:10px 14px;background-color:${THEME.surfaceRaised};color:${THEME.inkSecondary};font-size:12px;font-weight:600;">
          Items in order
        </td>
        <td align="right" style="padding:10px 14px;background-color:${THEME.surfaceRaised};color:${THEME.inkSecondary};font-size:12px;font-weight:600;">
          Amount
        </td>
      </tr>
      ${itemRows}
      <tr>
        <td style="padding:12px 14px;border-top:1px solid ${THEME.border};color:${THEME.inkPrimary};font-size:14px;font-weight:600;">
          Order total
        </td>
        <td align="right" style="padding:12px 14px;border-top:1px solid ${THEME.border};font-family:${FONT_MONO};color:${THEME.brand400};font-size:15px;font-weight:700;white-space:nowrap;">
          ${fmtTaka(total)}
        </td>
      </tr>
    </table>
  `;

  return { orderShort, total, summaryHtml };
}

function formatDeadline(releaseDate) {
  const dt = releaseDate ? new Date(releaseDate) : new Date(Date.now() + 24 * 3_600_000);
  if (Number.isNaN(dt.getTime())) return 'within 24 hours';
  return dt.toLocaleString('en-BD', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Dhaka',
  });
}

const buildOrderConfirmationHtml = (name, order = {}, orderUrl = '#') => {
  const safeUrl = sanitizeUrl(orderUrl);
  const { orderShort, summaryHtml } = formatOrderSummary(order, {
    statusColor: THEME.seal,
    totalLabel: 'Total held in escrow',
  });

  const bodyHtml = `
    <p style="margin:0 0 20px;color:${THEME.inkSecondary};font-size:15px;line-height:1.6;">
      Hi <strong style="color:${THEME.inkPrimary};">${escapeHtml(name)}</strong>, your payment has been received and your funds are locked in your TrustTrade BD escrow vault.
    </p>

    ${summaryHtml}

    <!-- Escrow protection note -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${THEME.surfaceRaised};border:1px solid ${THEME.borderHairline};border-left:3px solid ${THEME.brand500};border-radius:4px;margin-bottom:24px;">
      <tr>
        <td style="padding:12px 14px;color:${THEME.inkSecondary};font-size:13px;line-height:1.55;">
          Funds remain securely locked until courier delivery is confirmed and your 24-hour inspection window passes.
        </td>
      </tr>
    </table>

    <!-- Action button -->
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
      <tr>
        <td align="center" style="border-radius:8px;background-color:${THEME.brand500};">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;color:${THEME.inkPrimary};font-family:${FONT_SANS};font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">
            View order details
          </a>
        </td>
      </tr>
    </table>
  `;

  return renderEmailLayout({
    title: `Order confirmation #${orderShort} - TrustTrade BD`,
    heading: 'Order confirmed — funds held in escrow',
    bodyHtml,
    footerNote: 'Need help with this order? Open your order page to message the seller or contact support.',
  });
};

const buildOrderDeliveredHtml = (name, order = {}, orderUrl = '#') => {
  const safeUrl = sanitizeUrl(orderUrl);
  const deadlineText = escapeHtml(formatDeadline(order?.escrowReleaseDate));
  const { orderShort, total, summaryHtml } = formatOrderSummary(order, {
    statusColor: '#2F9C93',
    totalLabel: 'Escrow amount pending release',
  });

  const bodyHtml = `
    <p style="margin:0 0 20px;color:${THEME.inkSecondary};font-size:15px;line-height:1.6;">
      Hi <strong style="color:${THEME.inkPrimary};">${escapeHtml(name)}</strong>, your order <strong style="color:${THEME.inkPrimary};font-family:${FONT_MONO};">#${orderShort}</strong> has been delivered. Please inspect your package carefully.
    </p>

    <!-- 24-hour inspection & proof notice -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${THEME.surfaceRaised};border:1px solid ${THEME.border};border-left:3px solid ${THEME.seal};border-radius:6px;margin-bottom:20px;">
      <tr>
        <td style="padding:16px 18px;">
          <p style="margin:0 0 8px;color:${THEME.seal};font-size:13px;font-weight:600;">
            24-hour inspection &amp; video proof window
          </p>
          <p style="margin:0 0 10px;color:${THEME.inkPrimary};font-size:14px;line-height:1.6;">
            If you did not receive the right product, please open your order page within <strong>24 hours</strong> (before <span style="font-family:${FONT_MONO};color:${THEME.seal};">${deadlineText}</span>) and upload an unboxing video as proof.
          </p>
          <p style="margin:0 0 10px;color:${THEME.inkSecondary};font-size:13px;line-height:1.6;">
            State your reasons clearly with as much detail as possible explaining why the product you received is wrong, damaged, or incomplete so our admin team can review it fairly.
          </p>
          <p style="margin:0;color:${THEME.inkSecondary};font-size:13px;line-height:1.6;">
            Otherwise, after 24 hours, the escrowed payment (<strong style="font-family:${FONT_MONO};color:${THEME.brand400};">${fmtTaka(total)}</strong>) will automatically be released to the seller.
          </p>
        </td>
      </tr>
    </table>

    ${summaryHtml}

    <!-- Action button -->
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
      <tr>
        <td align="center" style="border-radius:8px;background-color:${THEME.brand500};">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;color:${THEME.inkPrimary};font-family:${FONT_SANS};font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">
            Inspect order or upload proof
          </a>
        </td>
      </tr>
    </table>
  `;

  return renderEmailLayout({
    title: `Order delivered #${orderShort} - 24h inspection window`,
    heading: 'Your order has been delivered',
    bodyHtml,
    footerNote: 'Everything looks good? You can also confirm delivery directly on your order page to release payment early.',
  });
};

// ── Main send helper & functions ──────────────────────────────────
const sanitizeEmailHeader = (value) => String(value || '').replace(/[\r\n]+/g, ' ').trim();

const dispatchMail = async ({ to, subject, text, html, previewLabel }) => {
  const transporter = await createTransporter();
  const info = await transporter.sendMail({
    from: `"TrustTrade BD" <${process.env.EMAIL_USER || 'noreply@trusttradebd.com'}>`,
    to: sanitizeEmailHeader(to),
    subject: sanitizeEmailHeader(subject),
    text,
    html,
  });

  if (!process.env.EMAIL_USER) {
    console.log(`\n[${previewLabel}] Open in browser: ${nodemailer.getTestMessageUrl(info)}\n`);
  }

  return info;
};

/**
 * Sends an OTP verification email.
 * @param {string} to   - Recipient email address
 * @param {string} otp  - 6-digit plaintext OTP
 * @param {string} name - Recipient's display name
 */
const sendVerificationEmail = (to, otp, name = 'there') =>
  dispatchMail({
    to,
    subject: `${otp} is your TrustTrade BD verification code`,
    text: `Hi ${name},\n\nYour TrustTrade BD verification code is: ${otp}\n\nIt expires in 10 minutes. Do not share it with anyone.\n\nIf you didn't register, ignore this email.`,
    html: buildOtpHtml(otp, name),
    previewLabel: 'Email Preview',
  });

/**
 * Sends a password reset email.
 * @param {string} to   - Recipient email address
 * @param {string} otp  - Password reset OTP
 * @param {string} name - Recipient's display name
 */
const sendPasswordResetEmail = (to, otp, name = 'there') =>
  dispatchMail({
    to,
    subject: 'Reset your TrustTrade BD password',
    text: `Hi ${name},\n\nWe received a request to reset your password. Your reset code is:\n\n${otp}\n\nThis code expires in 15 minutes.\n\nIf you didn't request this, you can safely ignore this email.`,
    html: buildResetPasswordHtml(otp, name),
    previewLabel: 'Password Reset Email Preview',
  });

/**
 * Sends an order confirmation email to the buyer.
 * @param {string} to       - Recipient email address
 * @param {string} name     - Buyer's display name
 * @param {Object} order    - The order document
 * @param {string} orderUrl - Direct link to the order page
 */
const sendOrderConfirmationEmail = (to, name, order, orderUrl) => {
  const orderShort = order?._id ? order._id.toString().slice(-8).toUpperCase() : 'ORDER';
  return dispatchMail({
    to,
    subject: `Order confirmed #${orderShort} - TrustTrade BD`,
    text: `Hi ${name},\n\nThank you for your order! Your order #${orderShort} for BDT ${order.totalAmount} has been confirmed and held in escrow.\n\nView order details: ${orderUrl}`,
    html: buildOrderConfirmationHtml(name, order, orderUrl),
    previewLabel: 'Order Confirmation Preview',
  });
};

/**
 * Sends a delivery notification email explaining the 24-hour video-proof dispute window.
 * @param {string} to       - Buyer email address
 * @param {string} name     - Buyer display name
 * @param {Object} order    - The order document
 * @param {string} orderUrl - Direct link to the order page
 */
const sendOrderDeliveredEmail = (to, name, order, orderUrl) => {
  const orderShort = order?._id ? order._id.toString().slice(-8).toUpperCase() : 'ORDER';
  const deadlineText = formatDeadline(order?.escrowReleaseDate);
  return dispatchMail({
    to,
    subject: `Order delivered #${orderShort} - 24h inspection window`,
    text:
      `Hi ${name},\n\nYour order #${orderShort} has been delivered.\n\n` +
      `If you did not receive the right product, please upload an unboxing video as proof within 24 hours (before ${deadlineText}) on your order page, and include clear reasons explaining why the item is incorrect or damaged.\n\n` +
      `Otherwise, after 24 hours pass, the escrowed funds (BDT ${order?.totalAmount ?? 0}) will automatically be released to the seller.\n\n` +
      `Inspect order or raise a dispute: ${orderUrl}`,
    html: buildOrderDeliveredHtml(name, order, orderUrl),
    previewLabel: 'Order Delivered Preview',
  });
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendOrderConfirmationEmail,
  sendOrderDeliveredEmail,
  buildOtpHtml,
  buildResetPasswordHtml,
  buildOrderConfirmationHtml,
  buildOrderDeliveredHtml,
};
