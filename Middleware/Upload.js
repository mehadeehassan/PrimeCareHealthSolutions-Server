import multer from 'multer';
import { IMAGE_UPLOAD_LIMIT_BYTES } from '../Config/Constants.js';
import { AppError } from '../Utils/AppError.js';

// Images are kept in memory only long enough to stream them to Cloudinary.
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMAGE_UPLOAD_LIMIT_BYTES, files: 1 },
  fileFilter(_req, file, callback) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(new AppError(400, 'Only JPEG, PNG or WebP images can be uploaded.'));
    }
    return callback(null, true);
  },
});
