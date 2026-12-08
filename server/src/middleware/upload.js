import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { UPLOAD_LIMITS } from '../utils/constants.js';

/**
 * Inspects leading file bytes so spoofed MIME headers or renamed executables are rejected.
 */
export function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // GIF: GIF87a or GIF89a
  const header6 = buffer.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return 'image/gif';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function createImageUploadMiddleware({ maxBytes, fieldName = 'file' }) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxBytes,
      files: 1,
    },
    fileFilter(_req, file, cb) {
      if (!UPLOAD_LIMITS.ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
        return cb(
          new ApiError(400, 'Only JPEG, PNG, WebP, or GIF image files are allowed', [
            { field: fieldName, message: 'Unsupported image MIME type' },
          ])
        );
      }
      return cb(null, true);
    },
  });

  return upload.single(fieldName);
}

export const uploadLogoMiddleware = createImageUploadMiddleware({
  maxBytes: UPLOAD_LIMITS.LOGO_MAX_BYTES,
  fieldName: 'logo',
});

export const uploadBannerMiddleware = createImageUploadMiddleware({
  maxBytes: UPLOAD_LIMITS.BANNER_MAX_BYTES,
  fieldName: 'banner',
});

export const uploadEventMediaMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: UPLOAD_LIMITS.BANNER_MAX_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!UPLOAD_LIMITS.ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
      return cb(
        new ApiError(400, 'Only JPEG, PNG, WebP, or GIF image files are allowed', [
          { field: file.fieldname, message: 'Unsupported image MIME type' },
        ])
      );
    }
    return cb(null, true);
  },
}).fields([
  { name: 'banner', maxCount: 1 },
  { name: 'logo', maxCount: 1 },
  { name: 'gallery', maxCount: 1 },
  { name: 'sectionImage', maxCount: 1 },
]);

export const uploadFormFilesMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: UPLOAD_LIMITS.FORM_FILE_MAX_BYTES,
    files: 5,
  },
  fileFilter(_req, file, cb) {
    if (!UPLOAD_LIMITS.ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
      return cb(
        new ApiError(400, 'Only JPEG, PNG, WebP, or GIF image files are allowed for form uploads', [
          { field: file.fieldname, message: 'Unsupported file type' },
        ])
      );
    }
    return cb(null, true);
  },
}).any();
