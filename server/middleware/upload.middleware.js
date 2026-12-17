const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinary');
const ApiError = require('../utils/apiError');

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-msvideo',
  'video/x-matroska',
]);

// Image storage (existing)
const imageStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'trustTradeBD',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    resource_type: 'image',
  },
});

// Video storage for dispute unboxing videos (max 100MB)
const videoStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'trustTradeBD/dispute-videos',
    resource_type: 'video',
    allowed_formats: ['mp4', 'mov', 'avi', 'webm', 'mkv'],
  },
});

const imageFileFilter = (_req, file, cb) => {
  if (!file || !ALLOWED_IMAGE_MIMES.has(String(file.mimetype || '').toLowerCase())) {
    return cb(ApiError.badRequest('Only JPG, PNG, and WebP images are allowed.'), false);
  }
  return cb(null, true);
};

const videoFileFilter = (_req, file, cb) => {
  if (!file || !ALLOWED_VIDEO_MIMES.has(String(file.mimetype || '').toLowerCase())) {
    return cb(ApiError.badRequest('Only MP4, MOV, AVI, WebM, and MKV videos are allowed.'), false);
  }
  return cb(null, true);
};

const upload = multer({
  storage: imageStorage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }, // 5MB
});

const uploadVideo = multer({
  storage: videoStorage,
  fileFilter: videoFileFilter,
  limits: { fileSize: 100 * 1024 * 1024, files: 1 }, // 100MB
});

module.exports = upload;
module.exports.uploadVideo = uploadVideo;
