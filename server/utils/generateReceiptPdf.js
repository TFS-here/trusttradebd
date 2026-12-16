const PDFDocument = require('pdfkit');

// Vault & Ledger print tokens (light ledger surface for crisp paper & PDF)
const EMERALD = '#1F7A5C';
const EMERALD_DARK = '#176B4F';
const EMERALD_SOFT = '#EAF4EF';
const EMERALD_BORDER = '#BFE0D2';
const BRASS = '#C9A05B';
const CANVAS = '#F2F4F1';
const WHITE = '#FFFFFF';
const BORDER = '#CBD2C8';
const BORDER_HAIR = '#E2E6E1';
const INK_PRIMARY = '#10140F';
const INK_SECONDARY = '#4B5B52';
const INK_TERTIARY = '#5B6A61';

const STATUS_STYLES = {
  PENDING_PAYMENT: { label: 'Payment pending', bg: '#F2F4F1', fg: '#55645C', border: '#CBD2C8' },
  LOCKED: { label: 'Funds locked in escrow', bg: '#F8F3E6', fg: '#9C7A3D', border: '#E4D3AD' },
  SHIPPED: { label: 'Shipped - in transit', bg: '#EDF3FA', fg: '#2E6BB0', border: '#C7DCF2' },
  DELIVERED: { label: 'Delivered - inspection window', bg: '#EAF5F4', fg: '#1F7A72', border: '#BEE4E0' },
  RELEASED: { label: 'Escrow settled & released', bg: '#EAF4EF', fg: '#176B4F', border: '#BFE0D2' },
  ON_HOLD: { label: 'Under dispute - on hold', bg: '#F8ECEE', fg: '#7A2A32', border: '#E5C2C6' },
  REFUNDED: { label: 'Refunded to buyer', bg: '#F2F4F1', fg: '#55645C', border: '#CBD2C8' },
  RETURNED: { label: 'Returned to seller', bg: '#F2F4F1', fg: '#55645C', border: '#CBD2C8' },
};

/**
 * Sanitize text for standard Type1 WinAnsi PDFKit fonts (Helvetica / Courier)
 * so non-WinAnsi characters (like emojis or BDT symbol) never render broken glyphs.
 */
function safeText(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  const cleaned = String(value)
    .replace(/\u09F3/g, 'BDT ')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
    .trim();
  return cleaned || fallback;
}

function fmtDate(iso) {
  if (!iso) return '-';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return safeText(iso, '-');
    const formatted = dt.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return safeText(formatted.replace(' at ', ', '), '-');
  } catch {
    return safeText(iso, '-');
  }
}

function fmtMoney(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'BDT 0.00';
  return `BDT ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function drawBrandMark(doc, x, y, scale = 1.12) {
  doc
    .save()
    .translate(x - 18 * scale, y - 20 * scale)
    .scale(scale)
    // Left T (Vault emerald)
    .path('M18 20 L30 20 L30 24 L26.5 24 L26.5 44 L21.5 44 L21.5 24 L18 24 Z')
    .fill(EMERALD)
    // Right T (Escrow brass)
    .path('M30 20 L44 20 L44 24 L39.5 24 L39.5 44 L34.5 44 L34.5 24 L30 24 Z')
    .fill(BRASS)
    // Seal diamond accent
    .path('M30.5 42 L32 39 L33.5 42 L32 45 Z')
    .fill(BRASS)
    .restore();
}

function drawItemsHeader(doc, y) {
  doc.rect(50, y, 495, 22).fill(EMERALD);
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(WHITE);
  doc.text('Item', 62, y + 7, { width: 230 });
  doc.text('Unit Price', 302, y + 7, { width: 82, align: 'right' });
  doc.text('Qty', 392, y + 7, { width: 46, align: 'right' });
  doc.text('Total', 446, y + 7, { width: 87, align: 'right' });
  return y + 22;
}

/**
 * Generate a Vault & Ledger PDF receipt for an order.
 * @param {Object} order - The populated order object
 * @returns {Promise<Buffer>} - Resolves to the PDF buffer
 */
function generateReceiptPdf(order = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const buffers = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const buyer = order.buyer || {};
      const seller = order.seller || {};
      const items = Array.isArray(order.items) ? order.items : [];
      const address = order.shippingAddress || {};

      const orderId = order._id ? String(order._id) : '';
      const orderShort = orderId ? orderId.slice(-8).toUpperCase() : 'UNKNOWN';
      const createdAt = fmtDate(order.createdAt);
      const status = order.escrowStatus || 'LOCKED';
      const total = Number(order.totalAmount || 0);
      const platformFee = Number(order.platformFee || 0);
      const tracking = safeText(order.trackingNumber, '');
      const paymentLabel =
        order.paymentMethod === 'sslcommerz' ? 'SSLCommerz Gateway' : 'TrustTrade Wallet';
      const tranId = safeText(order.sslcommerz?.tran_id, '');

      const pageBottom = 770;
      const ensureSpace = (y, needed) => {
        if (y + needed <= pageBottom) return y;
        doc.addPage();
        return 50;
      };

      // --- Header ---
      drawBrandMark(doc, 50, 44, 1.12);

      doc.font('Helvetica-Bold').fontSize(18).fillColor(INK_PRIMARY).text('TrustTrade BD', 90, 42);
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(INK_SECONDARY)
        .text('Escrow-Protected Peer Marketplace', 90, 64);

      doc
        .font('Helvetica-Bold')
        .fontSize(13)
        .fillColor(INK_PRIMARY)
        .text('ORDER RECEIPT', 320, 43, { width: 225, align: 'right', characterSpacing: 0.6 });
      doc
        .font('Courier-Bold')
        .fontSize(10)
        .fillColor(EMERALD_DARK)
        .text(`#${orderShort}`, 320, 60, { width: 225, align: 'right' });

      doc.moveTo(50, 88).lineTo(545, 88).lineWidth(1.5).stroke(EMERALD);
      doc.moveTo(50, 88).lineTo(122, 88).lineWidth(2).stroke(BRASS);

      // --- Escrow Status Banner ---
      let y = 102;
      const st = STATUS_STYLES[status] || {
        label: safeText(status, 'Order recorded'),
        bg: CANVAS,
        fg: INK_SECONDARY,
        border: BORDER,
      };
      doc.roundedRect(50, y, 495, 26, 4).fillAndStroke(st.bg, st.border);
      doc.font('Helvetica-Bold').fontSize(9).fillColor(st.fg).text(st.label, 62, y + 8, { width: 300 });
      doc
        .font('Courier-Bold')
        .fontSize(8.5)
        .fillColor(st.fg)
        .text(status, 340, y + 8.5, { width: 193, align: 'right' });

      y += 40;

      // --- Order Ledger (3-column dynamic card) ---
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(EMERALD_DARK).text('Order ledger', 50, y);
      y += 15;

      const buyerName = safeText(buyer.name, '-');
      const buyerEmail = safeText(buyer.email, '-');
      const buyerPhone = safeText(address.phone, '');
      const sellerName = safeText(seller.name, '-');
      const shopName = safeText(seller.sellerProfile?.shopName, sellerName);
      const sellerEmail = safeText(seller.email, '-');

      const col1Lines = [
        { text: `#${orderShort}`, font: 'Courier-Bold', size: 9, color: INK_PRIMARY },
        { text: `Placed: ${createdAt}`, font: 'Helvetica', size: 8, color: INK_SECONDARY },
        { text: `Method: ${paymentLabel}`, font: 'Helvetica', size: 8, color: INK_SECONDARY },
        {
          text: `Tracking: ${tracking || 'Pending'}`,
          font: 'Courier',
          size: 8,
          color: INK_SECONDARY,
        },
        ...(tranId ? [{ text: `Ref: ${tranId}`, font: 'Courier', size: 7.5, color: INK_TERTIARY }] : []),
      ];

      const col2Lines = [
        { text: buyerName, font: 'Helvetica-Bold', size: 9, color: INK_PRIMARY },
        { text: buyerEmail, font: 'Helvetica', size: 8, color: INK_SECONDARY },
        ...(buyerPhone ? [{ text: buyerPhone, font: 'Courier', size: 8, color: INK_TERTIARY }] : []),
      ];

      const col3Lines = [
        { text: shopName, font: 'Helvetica-Bold', size: 9, color: INK_PRIMARY },
        { text: sellerEmail, font: 'Helvetica', size: 8, color: INK_SECONDARY },
        ...(sellerName !== '-' && sellerName !== shopName
          ? [{ text: `Owner: ${sellerName}`, font: 'Helvetica', size: 8, color: INK_TERTIARY }]
          : []),
      ];

      const colW = 145;
      const measureCol = (lines) =>
        lines.reduce((acc, item) => {
          doc.font(item.font).fontSize(item.size);
          return acc + doc.heightOfString(item.text, { width: colW }) + 3;
        }, 0);

      const headerH = 22;
      const bodyH = Math.max(54, measureCol(col1Lines), measureCol(col2Lines), measureCol(col3Lines)) + 16;
      const totalCardH = headerH + bodyH;

      doc.roundedRect(50, y, 495, totalCardH, 4).fill(WHITE);
      doc.rect(50, y, 495, headerH).fill(CANVAS);
      doc.roundedRect(50, y, 495, totalCardH, 4).lineWidth(0.75).stroke(BORDER);
      doc.moveTo(50, y + headerH).lineTo(545, y + headerH).lineWidth(0.5).stroke(BORDER_HAIR);
      doc.moveTo(215, y).lineTo(215, y + totalCardH).lineWidth(0.5).stroke(BORDER_HAIR);
      doc.moveTo(380, y).lineTo(380, y + totalCardH).lineWidth(0.5).stroke(BORDER_HAIR);

      const col1X = 62;
      const col2X = 227;
      const col3X = 392;

      doc.font('Helvetica-Bold').fontSize(8).fillColor(INK_SECONDARY);
      doc.text('ORDER DETAILS', col1X, y + 7, { width: colW });
      doc.text('BUYER', col2X, y + 7, { width: colW });
      doc.text('SELLER', col3X, y + 7, { width: colW });

      const renderCol = (lines, xPos, startY) => {
        let curY = startY;
        lines.forEach((item) => {
          doc.font(item.font).fontSize(item.size).fillColor(item.color);
          doc.text(item.text, xPos, curY, { width: colW });
          curY += doc.heightOfString(item.text, { width: colW }) + 3;
        });
      };

      renderCol(col1Lines, col1X, y + headerH + 9);
      renderCol(col2Lines, col2X, y + headerH + 9);
      renderCol(col3Lines, col3X, y + headerH + 9);

      y += totalCardH + 18;

      // --- Items Purchased Table ---
      y = ensureSpace(y, 70);
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(EMERALD_DARK).text('Items purchased', 50, y);
      y += 15;

      let tableStartY = y;
      y = drawItemsHeader(doc, y);

      let itemsSubtotal = 0;

      if (items.length === 0) {
        const emptyH = 28;
        doc.rect(50, y, 495, emptyH).fill(WHITE);
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor(INK_TERTIARY)
          .text('No line items recorded for this order.', 62, y + 9, { width: 470 });
        y += emptyH;
        doc.rect(50, tableStartY, 495, y - tableStartY).lineWidth(0.75).stroke(BORDER);
      } else {
        items.forEach((item, index) => {
          const title = safeText(item.title, 'Product');
          const price = Number(item.price || 0);
          const qty = Number(item.quantity || 1);
          const lineTotal = price * qty;
          itemsSubtotal += lineTotal;

          doc.font('Helvetica').fontSize(8.5);
          const titleH = doc.heightOfString(title, { width: 228 });
          const rowH = Math.max(24, titleH + 12);

          if (y + rowH > pageBottom - 20) {
            doc.rect(50, tableStartY, 495, y - tableStartY).lineWidth(0.75).stroke(BORDER);
            doc.addPage();
            y = 50;
            tableStartY = y;
            y = drawItemsHeader(doc, y);
          }

          doc.rect(50, y, 495, rowH).fill(index % 2 === 1 ? CANVAS : WHITE);
          doc.moveTo(50, y + rowH).lineTo(545, y + rowH).lineWidth(0.5).stroke(BORDER_HAIR);

          doc.font('Helvetica').fontSize(8.5).fillColor(INK_PRIMARY).text(title, 62, y + 7, { width: 228 });
          doc.font('Courier').fontSize(8.5).fillColor(INK_SECONDARY);
          doc.text(fmtMoney(price), 302, y + 7, { width: 82, align: 'right' });
          doc.text(String(qty), 392, y + 7, { width: 46, align: 'right' });
          doc.font('Courier-Bold').fillColor(INK_PRIMARY).text(fmtMoney(lineTotal), 446, y + 7, {
            width: 87,
            align: 'right',
          });

          y += rowH;
        });

        doc.rect(50, tableStartY, 495, y - tableStartY).lineWidth(0.75).stroke(BORDER);
      }

      y += 14;

      // --- Financial Totals Ledger ---
      const summaryLinesNeeded = platformFee > 0 ? 84 : 44;
      y = ensureSpace(y, summaryLinesNeeded);

      if (Math.abs(itemsSubtotal - total) > 0.01 && items.length > 0) {
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor(INK_SECONDARY)
          .text('Items subtotal', 310, y, { width: 128, align: 'right' });
        doc
          .font('Courier')
          .fontSize(8.5)
          .fillColor(INK_PRIMARY)
          .text(fmtMoney(itemsSubtotal), 446, y, { width: 87, align: 'right' });
        y += 16;
      }

      doc.moveTo(310, y).lineTo(545, y).lineWidth(1.5).stroke(EMERALD);
      y += 8;

      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(INK_PRIMARY)
        .text('TOTAL PAID', 310, y + 1, { width: 128, align: 'right' });
      doc
        .font('Courier-Bold')
        .fontSize(10.5)
        .fillColor(EMERALD_DARK)
        .text(fmtMoney(total), 446, y, { width: 87, align: 'right' });
      y += 22;

      if (platformFee > 0) {
        const sellerRecv = Number(
          order.sellerReceives !== undefined ? order.sellerReceives : Math.max(0, total - platformFee)
        );
        doc.moveTo(310, y).lineTo(545, y).lineWidth(0.5).stroke(BORDER_HAIR);
        y += 7;
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor(INK_TERTIARY)
          .text('Platform escrow fee', 310, y, { width: 128, align: 'right' });
        doc
          .font('Courier')
          .fontSize(8)
          .fillColor(INK_SECONDARY)
          .text(`-${fmtMoney(platformFee)}`, 446, y, { width: 87, align: 'right' });
        y += 14;
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor(INK_TERTIARY)
          .text('Seller net settlement', 310, y, { width: 128, align: 'right' });
        doc
          .font('Courier-Bold')
          .fontSize(8)
          .fillColor(INK_PRIMARY)
          .text(fmtMoney(sellerRecv), 446, y, { width: 87, align: 'right' });
        y += 16;
      }

      y += 8;

      // --- Delivery Address ---
      const addrParts = [
        safeText(address.fullName),
        safeText(address.address),
        [safeText(address.city), safeText(address.district), safeText(address.postalCode)]
          .filter(Boolean)
          .join(', '),
        address.phone ? `Phone: ${safeText(address.phone)}` : '',
      ].filter(Boolean);

      if (addrParts.length > 0) {
        const addrText = addrParts.join('\n');
        doc.font('Helvetica').fontSize(9);
        const addrHeight = doc.heightOfString(addrText, { width: 471, lineGap: 3 });
        const boxH = Math.max(46, addrHeight + 20);

        y = ensureSpace(y, boxH + 30);
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor(EMERALD_DARK).text('Delivery address', 50, y);
        y += 15;

        doc.roundedRect(50, y, 495, boxH, 4).fillAndStroke(CANVAS, BORDER);
        doc.font('Helvetica').fontSize(9).fillColor(INK_PRIMARY).text(addrText, 62, y + 10, {
          width: 471,
          lineGap: 3,
        });
        y += boxH + 16;
      }

      // --- Escrow Protection Note ---
      const escrowTitle = 'ESCROW PROTECTION';
      const escrowNote =
        'Your payment is protected by TrustTrade BD Escrow. Funds remain locked in the vault until delivery is confirmed and the inspection window clears. For help or disputes, open your order page.';
      doc.font('Helvetica').fontSize(8);
      const noteTextH = doc.heightOfString(escrowNote, { width: 465, lineGap: 2 });
      const noteBoxH = Math.max(42, noteTextH + 26);

      y = ensureSpace(y, noteBoxH + 45);
      doc.roundedRect(50, y, 495, noteBoxH, 4).fillAndStroke(EMERALD_SOFT, EMERALD_BORDER);
      doc.rect(50, y, 3, noteBoxH).fill(EMERALD);
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(EMERALD_DARK)
        .text(escrowTitle, 62, y + 9, { characterSpacing: 0.6 });
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(INK_PRIMARY)
        .text(escrowNote, 62, y + 21, { width: 465, lineGap: 2 });

      y += noteBoxH + 18;

      // --- Footer ---
      y = ensureSpace(y, 34);
      doc.moveTo(50, y).lineTo(545, y).lineWidth(0.5).stroke(BORDER_HAIR);
      y += 9;
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(INK_TERTIARY)
        .text('TrustTrade BD  |  Escrow-Protected Peer Marketplace  |  support@trusttrade.bd', 50, y, {
          align: 'center',
          width: 495,
        });
      y += 12;

      const genDate = fmtDate(new Date());
      doc
        .font('Courier')
        .fontSize(7.5)
        .fillColor(INK_TERTIARY)
        .text(`Generated ${genDate}  |  Order #${orderShort}  |  Computer-generated ledger receipt`, 50, y, {
          align: 'center',
          width: 495,
        });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateReceiptPdf,
};
