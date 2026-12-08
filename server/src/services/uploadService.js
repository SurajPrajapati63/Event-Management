import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { cloudinary } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { detectImageMime } from '../middleware/upload.js';
import { ApiError } from '../utils/ApiError.js';
import { UPLOAD_LIMITS } from '../utils/constants.js';

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const ALLOWED_FOLDERS = new Set(['logos', 'banners', 'events', 'speakers', 'sponsors', 'form-files']);

function resolveSafeFolder(folder) {
  if (!ALLOWED_FOLDERS.has(folder)) {
    throw new ApiError(400, 'Invalid upload folder');
  }
  return folder;
}

function uploadBufferToCloudinary(buffer, folder, publicIdBase) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `eventhub/${folder}`,
        public_id: publicIdBase,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    stream.end(buffer);
  });
}

export async function uploadImage(
  file,
  { folder = 'logos', maxBytes = UPLOAD_LIMITS.LOGO_MAX_BYTES, fieldName = 'file' } = {}
) {
  if (!file || !file.buffer) {
    throw new ApiError(400, 'Image file is required', [
      { field: fieldName, message: 'No file uploaded' },
    ]);
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new ApiError(400, `File size must not exceed ${maxMb} MB`, [
      { field: fieldName, message: `Max file size is ${maxMb} MB` },
    ]);
  }

  const detectedMime = detectImageMime(file.buffer);
  if (!detectedMime || !MIME_TO_EXT[detectedMime]) {
    throw new ApiError(400, 'Invalid or corrupted image file (failed signature check)', [
      { field: fieldName, message: 'File contents do not match a supported image format' },
    ]);
  }

  const safeFolder = resolveSafeFolder(folder);
  const ext = MIME_TO_EXT[detectedMime];
  const randomName = crypto.randomUUID();

  if (env.STORAGE_DRIVER === 'cloudinary') {
    return uploadBufferToCloudinary(file.buffer, safeFolder, randomName);
  }

  // Local disk driver fallback
  const uploadRoot = path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR);
  const targetDir = path.join(uploadRoot, safeFolder);
  await fs.mkdir(targetDir, { recursive: true });

  const fileName = `${randomName}.${ext}`;
  const absolutePath = path.join(targetDir, fileName);

  await fs.writeFile(absolutePath, file.buffer);

  return {
    url: `/uploads/${safeFolder}/${fileName}`,
    publicId: `local:${safeFolder}/${fileName}`,
  };
}

export async function deleteAsset(publicId) {
  if (!publicId || typeof publicId !== 'string') return;

  if (publicId.startsWith('local:')) {
    const relativePath = publicId.slice('local:'.length);
    const uploadRoot = path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR);
    const resolvedTarget = path.resolve(uploadRoot, relativePath);

    // Prevent path traversal outside the upload root
    if (!resolvedTarget.startsWith(uploadRoot + path.sep)) {
      return;
    }

    try {
      await fs.unlink(resolvedTarget);
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.warn('Failed to remove local asset:', err.message);
      }
    }
    return;
  }

  if (env.STORAGE_DRIVER === 'cloudinary') {
    try {
      await cloudinary.uploader.destroy(publicId);
    } catch (err) {
      console.warn('Failed to remove Cloudinary asset:', err.message);
    }
  }
}
