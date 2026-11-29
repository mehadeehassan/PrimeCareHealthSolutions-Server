import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { TestService } from '../Service/TestService.js';
import {
  displayName,
  documentId,
  recordActivity,
  statusAction,
} from './ControllerUtils.js';

export const TestController = {
  async listPublic(req, res) {
    const result = await TestService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Tests loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await TestService.listAdmin(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Tests loaded.',
      pagination: result.pagination,
    });
  },

  async qualitySummary(_req, res) {
    const summary = await TestService.qualitySummary();
    return sendSuccess(res, summary, { message: 'Test data quality loaded.' });
  },

  async getPublic(req, res) {
    const test = await TestService.get(req.validated.params.slug, true);
    return sendSuccess(res, test, { message: 'Test loaded.' });
  },

  async getAdmin(req, res) {
    const test = await TestService.get(req.validated.params.id, false);
    return sendSuccess(res, test, { message: 'Test loaded.' });
  },

  async create(req, res) {
    const test = await TestService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'test',
      resourceId: documentId(test),
      description: `Created diagnostic test ${displayName(test)}.`,
      metadata: { status: test.status },
    });
    return sendCreated(res, test, 'Test created.');
  },

  async update(req, res) {
    const test = await TestService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'test',
      resourceId: documentId(test),
      description: `Updated diagnostic test ${displayName(test)}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, test, { message: 'Test updated.' });
  },

  async delete(req, res) {
    const test = await TestService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'test',
      resourceId: documentId(test),
      description: `Deleted diagnostic test ${displayName(test)}.`,
    });
    return sendDeleted(res, 'Test deleted.');
  },

  async setStatus(req, res) {
    const test = await TestService.setStatus(
      req.validated.params.id,
      req.validated.body.status,
      req.auth.user,
    );
    await recordActivity(req, {
      action: statusAction(test.status),
      resource: 'test',
      resourceId: documentId(test),
      description: `Changed test ${displayName(test)} status to ${test.status}.`,
      metadata: { status: test.status },
    });
    return sendSuccess(res, test, { message: 'Test status updated.' });
  },

  async setFeatured(req, res) {
    const test = await TestService.setFeatured(
      req.validated.params.id,
      req.validated.body.featured,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'test',
      resourceId: documentId(test),
      description: `Set test ${displayName(test)} featured=${test.featured}.`,
      metadata: { featured: test.featured },
    });
    return sendSuccess(res, test, { message: 'Test featured status updated.' });
  },
  async setReviewStatus(req, res) {
    const test = await TestService.setReviewStatus(
      req.validated.params.id,
      req.validated.body.reviewStatus,
      req.validated.body.reviewReason,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'test',
      resourceId: documentId(test),
      description: `Changed test ${displayName(test)} review status to ${req.validated.body.reviewStatus}.`,
      metadata: { reviewStatus: req.validated.body.reviewStatus },
    });
    return sendSuccess(res, test, { message: 'Test review status updated.' });
  },
  async reorder(req, res) {
    const result = await TestService.reorder(req.validated.body.ids, req.validated.body.categoryId);
    return sendSuccess(res, result, { message: 'Tests reordered.' });
  },
};
