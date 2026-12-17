const mongoose = require('mongoose');
const Message = require('../models/Message.model');
const Order = require('../models/Order.model');
const ApiError = require('../utils/apiError');
const { isSafeCloudinaryUrl } = require('../utils/urlSecurity');

// Strict RegEx patterns to detect off-platform leaks
const PHONE_REGEX = /(?:\+?88)?01[3-9]\d{8}/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PAYMENT_KEYWORD_REGEX = /\b(bkash|nagad|rocket|upay|send money|cash out|personal number)\b/i;

const isMessageSafe = (text) => {
  if (!text) return true;
  
  const strippedText = text.replace(/[\s-.]/g, '');
  if (/(?:\+?88)?01[3-9]\d{8}/.test(strippedText)) return false;
  
  if (EMAIL_REGEX.test(text)) return false;
  if (PAYMENT_KEYWORD_REGEX.test(text)) return false;

  return true;
};

/**
 * Send a Message (Vercel-compatible REST endpoint)
 * POST /api/chat
 */
exports.sendMessage = async (req, res, next) => {
  try {
    const { orderId, text, attachmentUrl } = req.body;
    const senderId = req.user._id;

    if (!orderId || typeof orderId !== 'string' || !mongoose.isValidObjectId(orderId) || (!text && !attachmentUrl)) {
      return next(ApiError.badRequest('Missing or invalid orderId or message content.'));
    }

    if (text !== undefined && typeof text !== 'string') {
      return next(ApiError.badRequest('Message text must be a string.'));
    }

    if (attachmentUrl !== undefined && typeof attachmentUrl !== 'string') {
      return next(ApiError.badRequest('Attachment URL must be a string.'));
    }

    const cleanAttachmentUrl = attachmentUrl ? attachmentUrl.trim() : '';
    if (cleanAttachmentUrl && !isSafeCloudinaryUrl(cleanAttachmentUrl)) {
      return next(ApiError.badRequest('Attachment URL must be a valid HTTPS Cloudinary URL.'));
    }

    // Basic validation: Ensure order exists
    const order = await Order.findById(orderId);
    if (!order) {
      return next(ApiError.notFound('Order'));
    }

    // Ensure userId is either buyer or seller
    if (order.buyer.toString() !== senderId.toString() && order.seller.toString() !== senderId.toString()) {
      return next(ApiError.forbidden('Unauthorized to send messages in this chat.'));
    }

    // CRITICAL FRAUD FILTER (inspect both message text and attachment URL)
    if (!isMessageSafe(text) || (cleanAttachmentUrl && !isMessageSafe(cleanAttachmentUrl))) {
      return next(ApiError.badRequest('⚠️ Sharing off-platform contact or payment details violates TrustTrade BD safety guidelines.'));
    }

    const message = await Message.create({
      order: orderId,
      sender: senderId,
      text: text || (cleanAttachmentUrl ? 'Image' : ''),
      attachmentUrl: cleanAttachmentUrl,
    });

    res.status(201).json({
      status: 'success',
      data: message
    });
  } catch (error) {
    return next(ApiError.internal(error.message));
  }
};

/**
 * Get Messages for an Order
 * GET /api/chat/:orderId
 */
exports.getMessages = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const userId = req.user._id;

    if (!mongoose.isValidObjectId(orderId)) {
      return next(ApiError.badRequest('Invalid order ID.'));
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return next(ApiError.notFound('Order'));
    }

    if (order.buyer.toString() !== userId.toString() && order.seller.toString() !== userId.toString()) {
      return next(ApiError.forbidden('Unauthorized to view this chat.'));
    }

    const messages = await Message.find({ order: orderId }).sort('createdAt');

    res.status(200).json({
      status: 'success',
      results: messages.length,
      data: messages
    });
  } catch (error) {
    return next(ApiError.internal(error.message));
  }
};
