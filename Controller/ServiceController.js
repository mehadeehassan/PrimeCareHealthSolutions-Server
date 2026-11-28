import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { ServiceService } from '../Service/ServiceService.js';
import {
  displayName,
  documentId,
  recordActivity,
  statusAction,
} from './ControllerUtils.js';

export const ServiceController = {
  async listPublic(req, res) {
    const result = await ServiceService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Services loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await ServiceService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Services loaded.',
      pagination: result.pagination,
    });
  },

  async getPublic(req, res) {
    const service = await ServiceService.get(req.validated.params.slug, true);
    return sendSuccess(res, service, { message: 'Service loaded.' });
  },

  async getAdmin(req, res) {
    const service = await ServiceService.get(req.validated.params.id, false);
    return sendSuccess(res, service, { message: 'Service loaded.' });
  },

  async create(req, res) {
    const service = await ServiceService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'service',
      resourceId: documentId(service),
      description: `Created service ${displayName(service)}.`,
      metadata: { status: service.status },
    });
    return sendCreated(res, service, 'Service created.');
  },

  async update(req, res) {
    const service = await ServiceService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'service',
      resourceId: documentId(service),
      description: `Updated service ${displayName(service)}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, service, { message: 'Service updated.' });
  },

  async delete(req, res) {
    const service = await ServiceService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'service',
      resourceId: documentId(service),
      description: `Deleted service ${displayName(service)}.`,
    });
    return sendDeleted(res, 'Service deleted.');
  },

  async setStatus(req, res) {
    const service = await ServiceService.setStatus(
      req.validated.params.id,
      req.validated.body.status,
      req.auth.user,
    );
    await recordActivity(req, {
      action: statusAction(service.status),
      resource: 'service',
      resourceId: documentId(service),
      description: `Changed service ${displayName(service)} status to ${service.status}.`,
      metadata: { status: service.status },
    });
    return sendSuccess(res, service, { message: 'Service status updated.' });
  },

  async setFeatured(req, res) {
    const service = await ServiceService.setFeatured(
      req.validated.params.id,
      req.validated.body.featured,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'service',
      resourceId: documentId(service),
      description: `Set service ${displayName(service)} featured=${service.featured}.`,
      metadata: { featured: service.featured },
    });
    return sendSuccess(res, service, { message: 'Service featured status updated.' });
  },
};
