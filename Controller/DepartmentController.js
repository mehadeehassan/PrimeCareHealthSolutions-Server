import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { DepartmentService } from '../Service/DepartmentService.js';
import {
  displayName,
  documentId,
  recordActivity,
  statusAction,
} from './ControllerUtils.js';

export const DepartmentController = {
  async listPublic(req, res) {
    const result = await DepartmentService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Departments loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await DepartmentService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Departments loaded.',
      pagination: result.pagination,
    });
  },

  async getPublic(req, res) {
    const department = await DepartmentService.get(req.validated.params.slug, true);
    return sendSuccess(res, department, { message: 'Department loaded.' });
  },

  async getAdmin(req, res) {
    const department = await DepartmentService.get(req.validated.params.id, false);
    return sendSuccess(res, department, { message: 'Department loaded.' });
  },

  async create(req, res) {
    const department = await DepartmentService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'department',
      resourceId: documentId(department),
      description: `Created department ${displayName(department)}.`,
    });
    return sendCreated(res, department, 'Department created.');
  },

  async update(req, res) {
    const department = await DepartmentService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'department',
      resourceId: documentId(department),
      description: `Updated department ${displayName(department)}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, department, { message: 'Department updated.' });
  },

  async delete(req, res) {
    const department = await DepartmentService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'department',
      resourceId: documentId(department),
      description: `Deleted department ${displayName(department)}.`,
    });
    return sendDeleted(res, 'Department deleted.');
  },

  async setStatus(req, res) {
    const department = await DepartmentService.update(
      req.validated.params.id,
      { status: req.validated.body.status },
      req.auth.user,
    );
    await recordActivity(req, {
      action: statusAction(department.status),
      resource: 'department',
      resourceId: documentId(department),
      description: `Changed department ${displayName(department)} status to ${department.status}.`,
      metadata: { status: department.status },
    });
    return sendSuccess(res, department, { message: 'Department status updated.' });
  },
  async reorder(req, res) {
    const result = await DepartmentService.reorder(req.validated.body.ids);
    return sendSuccess(res, result, { message: 'Departments reordered.' });
  },
};
