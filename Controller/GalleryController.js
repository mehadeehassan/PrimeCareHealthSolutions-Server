import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { GalleryService } from '../Service/GalleryService.js';
import { displayName, documentId, recordActivity } from './ControllerUtils.js';

export const GalleryController = {
  async listPublic(req, res) {
    const result = await GalleryService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Gallery loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await GalleryService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Gallery loaded.',
      pagination: result.pagination,
    });
  },

  async getAdmin(req, res) {
    const item = await GalleryService.get(req.validated.params.id);
    return sendSuccess(res, item, { message: 'Gallery image loaded.' });
  },

  async create(req, res) {
    const item = await GalleryService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'gallery',
      resourceId: documentId(item),
      description: `Added gallery image ${displayName(item)}.`,
    });
    return sendCreated(res, item, 'Gallery image added.');
  },

  async update(req, res) {
    const item = await GalleryService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'gallery',
      resourceId: documentId(item),
      description: `Updated gallery image ${displayName(item)}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, item, { message: 'Gallery image updated.' });
  },

  async delete(req, res) {
    const item = await GalleryService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'gallery',
      resourceId: documentId(item),
      description: `Deleted gallery image ${displayName(item)}.`,
    });
    return sendDeleted(res, 'Gallery image deleted.');
  },
};
