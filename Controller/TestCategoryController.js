import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { TestCategoryService } from '../Service/TestCategoryService.js';
import {
  displayName,
  documentId,
  recordActivity,
  statusAction,
} from './ControllerUtils.js';

export const TestCategoryController = {
  async listPublic(req, res) {
    const result = await TestCategoryService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Test categories loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await TestCategoryService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Test categories loaded.',
      pagination: result.pagination,
    });
  },

  async getPublic(req, res) {
    const category = await TestCategoryService.get(req.validated.params.slug, true);
    return sendSuccess(res, category, { message: 'Test category loaded.' });
  },

  async getAdmin(req, res) {
    const category = await TestCategoryService.get(req.validated.params.id, false);
    return sendSuccess(res, category, { message: 'Test category loaded.' });
  },

  async create(req, res) {
    const category = await TestCategoryService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'test_category',
      resourceId: documentId(category),
      description: `Created test category ${displayName(category)}.`,
    });
    return sendCreated(res, category, 'Test category created.');
  },

  async update(req, res) {
    const category = await TestCategoryService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'test_category',
      resourceId: documentId(category),
      description: `Updated test category ${displayName(category)}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, category, { message: 'Test category updated.' });
  },

  async delete(req, res) {
    const category = await TestCategoryService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'test_category',
      resourceId: documentId(category),
      description: `Deleted test category ${displayName(category)}.`,
    });
    return sendDeleted(res, 'Test category deleted.');
  },

  async setStatus(req, res) {
    const category = await TestCategoryService.update(
      req.validated.params.id,
      { status: req.validated.body.status },
      req.auth.user,
    );
    await recordActivity(req, {
      action: statusAction(category.status),
      resource: 'test_category',
      resourceId: documentId(category),
      description: `Changed test category ${displayName(category)} status to ${category.status}.`,
      metadata: { status: category.status },
    });
    return sendSuccess(res, category, { message: 'Test category status updated.' });
  },
  async reorder(req, res) {
    const result = await TestCategoryService.reorder(req.validated.body.ids, req.validated.body.departmentId);
    return sendSuccess(res, result, { message: 'Test categories reordered.' });
  },
};
