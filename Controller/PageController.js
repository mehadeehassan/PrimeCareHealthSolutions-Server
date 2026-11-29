import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { PageService } from '../Service/PageService.js';
import {
  displayName,
  documentId,
  recordActivity,
  statusAction,
} from './ControllerUtils.js';

export const PageController = {
  async getPublic(req, res) {
    const page = await PageService.getPublicBySlug(req.validated.params.slug);
    return sendSuccess(res, page, { message: 'Page loaded.' });
  },

  async listPublic(req, res) {
    const result = await PageService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Pages loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await PageService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Pages loaded.',
      pagination: result.pagination,
    });
  },

  async getAdmin(req, res) {
    const page = await PageService.get(req.validated.params.id);
    return sendSuccess(res, page, { message: 'Page loaded.' });
  },

  async create(req, res) {
    const page = await PageService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'page',
      resourceId: documentId(page),
      description: `Created page ${displayName(page)}.`,
      metadata: { status: page.status, type: page.type },
    });
    return sendCreated(res, page, 'Page created.');
  },

  async update(req, res) {
    const page = await PageService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'page',
      resourceId: documentId(page),
      description: `Updated page ${displayName(page)}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, page, { message: 'Page updated.' });
  },

  async delete(req, res) {
    const page = await PageService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'page',
      resourceId: documentId(page),
      description: `Deleted page ${displayName(page)}.`,
    });
    return sendDeleted(res, 'Page deleted.');
  },

  async setStatus(req, res) {
    const page = await PageService.setStatus(
      req.validated.params.id,
      req.validated.body.status,
      req.auth.user,
    );
    await recordActivity(req, {
      action: statusAction(page.status),
      resource: 'page',
      resourceId: documentId(page),
      description: `Changed page ${displayName(page)} status to ${page.status}.`,
      metadata: { status: page.status },
    });
    return sendSuccess(res, page, { message: 'Page status updated.' });
  },
};
