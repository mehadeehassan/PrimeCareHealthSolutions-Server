import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { FaqService } from '../Service/FaqService.js';
import {
  displayName,
  documentId,
  recordActivity,
  statusAction,
} from './ControllerUtils.js';

export const FaqController = {
  async listPublic(req, res) {
    const result = await FaqService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'FAQs loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await FaqService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'FAQs loaded.',
      pagination: result.pagination,
    });
  },

  async getAdmin(req, res) {
    const faq = await FaqService.get(req.validated.params.id);
    return sendSuccess(res, faq, { message: 'FAQ loaded.' });
  },

  async create(req, res) {
    const faq = await FaqService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'faq',
      resourceId: documentId(faq),
      description: `Created FAQ ${displayName(faq)}.`,
      metadata: { status: faq.status },
    });
    return sendCreated(res, faq, 'FAQ created.');
  },

  async update(req, res) {
    const faq = await FaqService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'faq',
      resourceId: documentId(faq),
      description: `Updated FAQ ${displayName(faq)}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, faq, { message: 'FAQ updated.' });
  },

  async delete(req, res) {
    const faq = await FaqService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'faq',
      resourceId: documentId(faq),
      description: `Deleted FAQ ${displayName(faq)}.`,
    });
    return sendDeleted(res, 'FAQ deleted.');
  },

  async setStatus(req, res) {
    const faq = await FaqService.setStatus(
      req.validated.params.id,
      req.validated.body.status,
      req.auth.user,
    );
    await recordActivity(req, {
      action: statusAction(faq.status),
      resource: 'faq',
      resourceId: documentId(faq),
      description: `Changed FAQ ${displayName(faq)} status to ${faq.status}.`,
      metadata: { status: faq.status },
    });
    return sendSuccess(res, faq, { message: 'FAQ status updated.' });
  },
};
