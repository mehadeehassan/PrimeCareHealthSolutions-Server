import multer from 'multer';
import { IMAGE_UPLOAD_LIMIT_BYTES } from '../Config/Constants.js';
import { AppError } from '../Utils/AppError.js';

// Images are kept in memory only long enough to stream them to Cloudinary.
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMAGE_UPLOAD_LIMIT_BYTES, files: 1 },
  fileFilter(_req, file, callback) {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return callback(new AppError(400, 'Only image files can be uploaded.'));
    }
    return callback(null, true);
  },
});
