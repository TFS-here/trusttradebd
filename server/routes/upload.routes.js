const express = require('express');
const rateLimit = require('express-rate-limit');
const upload = require('../middleware/upload.middleware');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?._id?.toString() || req.ip,
  message: {
    status: 'fail',
    message: 'Too many file uploads. Please try again later.',
  },
});

// Image upload (existing)
router.post('/', protect, uploadLimiter, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ status: 'fail', message: 'No file uploaded' });
  }
  res.json({
    status: 'success',
    data: { url: req.file.path },
  });
});

// Video upload for dispute unboxing evidence (max 100MB)
router.post('/video', protect, uploadLimiter, upload.uploadVideo.single('video'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ status: 'fail', message: 'No video file uploaded' });
  }
  res.json({
    status: 'success',
    data: { url: req.file.path },
  });
});

module.exports = router;
