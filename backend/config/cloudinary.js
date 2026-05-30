/**
 * File upload configuration.
 * Uses Cloudinary when real credentials are configured.
 * Falls back to local disk storage (backend/uploads/) otherwise.
 */
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const API_KEY = process.env.CLOUDINARY_API_KEY;
const API_SECRET = process.env.CLOUDINARY_API_SECRET;

// Check if real Cloudinary credentials are provided
const hasRealCloudinary =
  CLOUD_NAME &&
  CLOUD_NAME !== 'demo_cloud' &&
  API_KEY &&
  API_KEY !== '123456789' &&
  API_SECRET &&
  API_SECRET !== 'abcdefg';

let upload;

if (hasRealCloudinary) {
  const cloudinary = require('cloudinary').v2;
  const { CloudinaryStorage } = require('multer-storage-cloudinary');

  cloudinary.config({
    cloud_name: CLOUD_NAME,
    api_key: API_KEY,
    api_secret: API_SECRET,
  });

  const storage = new CloudinaryStorage({
    cloudinary,
    params: {
      folder: 'tirtha-kshetra',
      allowed_formats: ['jpg', 'png', 'jpeg', 'webp'],
    },
  });

  upload = multer({ storage });
  console.log('[UPLOAD] Using Cloudinary storage');
} else {
  // ── Local disk storage fallback ────────────────────────────────────────────
  const uploadsDir = path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const safeExt = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
      cb(null, `${Date.now()}-${file.fieldname}${safeExt}`);
    },
  });

  const allowedMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const fileFilter = (_req, file, cb) => {
    if (allowedMime.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, JPEG, PNG, and WEBP images are allowed'), false);
    }
  };

  upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  });

  console.log('[UPLOAD] Cloudinary credentials not configured – using local disk storage at', uploadsDir);
}

module.exports = upload;
