import { sendSuccess, sendCreated } from '../Utils/Response.js';
import { UploadService } from '../Service/UploadService.js';
import { deleteImage } from '../Config/Cloudinary.js';
import { recordActivity } from './ControllerUtils.js';

export const UploadController = {
  async upload(req, res) {
    const result = await UploadService.uploadImage(req.file, req.validated.body.folder);
    await recordActivity(req, {
      action: 'create',
      resource: 'upload',
      resourceId: result.publicId,
      description: `Uploaded image to ${req.validated.body.folder}.`,
      metadata: { folder: req.validated.body.folder, format: result.format },
    });
    return sendCreated(res, result, 'Image uploaded.');
  },

  async delete(req, res) {
    const result = await deleteImage(req.validated.body.publicId);
    await recordActivity(req, {
      action: 'delete',
      resource: 'upload',
      resourceId: req.validated.body.publicId,
      description: 'Deleted an uploaded image.',
      metadata: { result: result.result },
    });
    return sendSuccess(res, result, { message: 'Image deleted.' });
  },
};
