import { AppError } from '../Utils/AppError.js';
import { uploadImageBuffer } from '../Config/Cloudinary.js';

export const UploadService = {
  async uploadImage(file, folder) {
    if (!file?.buffer?.length) {
      throw new AppError(400, 'An image file is required.');
    }
    const result = await uploadImageBuffer(file.buffer, folder);
    return result;
  },
};
