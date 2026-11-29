import { AppError } from '../Utils/AppError.js';
import {
  deleteImage as deleteCloudinaryImage,
  uploadImageBuffer,
} from '../Config/Cloudinary.js';
import { IMAGE_UPLOAD_LIMIT_BYTES } from '../Config/Constants.js';
import { ImageReferenceRepository } from '../Repository/ImageReferenceRepository.js';

const IMAGE_SIGNATURES = {
  'image/jpeg': (buffer) =>
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff,
  'image/png': (buffer) =>
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (buffer) =>
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP',
};

export function hasSupportedImageSignature(mimeType, buffer) {
  const signature = IMAGE_SIGNATURES[mimeType];
  return Boolean(Buffer.isBuffer(buffer) && signature?.(buffer));
}

export const UploadService = {
  async uploadImage(file, folder) {
    if (!file?.buffer?.length) {
      throw new AppError(400, 'An image file is required.');
    }
    if (file.buffer.length > IMAGE_UPLOAD_LIMIT_BYTES) {
      throw new AppError(413, 'Image files must be 5 MB or smaller.');
    }
    if (!hasSupportedImageSignature(file.mimetype, file.buffer)) {
      throw new AppError(400, 'The image contents do not match a supported image format.');
    }
    const result = await uploadImageBuffer(file.buffer, folder);
    return result;
  },
  async deleteImage(publicId) {
    const references = await ImageReferenceRepository.findReference(publicId);
    if (references.length > 0) {
      throw new AppError(409, 'This image is still referenced by application content.');
    }
    return deleteCloudinaryImage(publicId);
  },
};
