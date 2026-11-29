// Cloudinary is used for image storage. MongoDB only keeps the URL and public
// id, never the image bytes.
import { v2 as cloudinary } from 'cloudinary';
import { env } from './Env.js';
import { AppError } from '../Utils/AppError.js';

const UPLOAD_FOLDER_MAP = {
  'test-categories': 'tests',
  testimonials: 'testimonials',
  packages: 'packages',
  pages: 'site',
  settings: 'site',
};

if (env.isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

export function assertCloudinaryConfigured() {
  if (!env.isCloudinaryConfigured) {
    throw new AppError(
      503,
      'Image storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.',
    );
  }
}

export function uploadImageBuffer(buffer, folder) {
  assertCloudinaryConfigured();
  const targetFolder = `${env.cloudinary.folder}/${UPLOAD_FOLDER_MAP[folder] || folder}`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: targetFolder,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        transformation: [
          { width: 2000, height: 2000, crop: 'limit' },
          { quality: 'auto', fetch_format: 'auto' },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
          format: result.format,
          bytes: result.bytes,
          originalFilename: result.original_filename,
          resourceType: result.resource_type,
        });
      },
    );
    stream.end(buffer);
  });
}

export async function deleteImage(publicId) {
  assertCloudinaryConfigured();
  const prefix = env.cloudinary.folder ? `${env.cloudinary.folder}/` : '';
  if (prefix && !String(publicId).startsWith(prefix)) {
    throw new AppError(400, 'This image does not belong to the application folder.');
  }
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });
  return result;
}
