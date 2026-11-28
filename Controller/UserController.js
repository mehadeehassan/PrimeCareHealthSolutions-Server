import { sendSuccess, sendCreated } from '../Utils/Response.js';
import { UserService } from '../Service/UserService.js';
import { recordActivity } from './ControllerUtils.js';

export const UserController = {
  async list(req, res) {
    const result = await UserService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Users loaded.',
      pagination: result.pagination,
    });
  },

  async get(req, res) {
    const user = await UserService.get(req.validated.params.id);
    return sendSuccess(res, user, { message: 'User loaded.' });
  },

  async create(req, res) {
    const created = await UserService.create(req.validated.body, req);
    await recordActivity(req, {
      action: 'create',
      resource: 'user',
      resourceId: String(created?.id || created?._id || ''),
      description: `Created user ${req.validated.body.email}.`,
      metadata: { role: req.validated.body.role },
    });
    return sendCreated(res, created, 'User created.');
  },

  async update(req, res) {
    const user = await UserService.update(req.validated.params.id, req.validated.body, req);
    await recordActivity(req, {
      action: 'update',
      resource: 'user',
      resourceId: user.id,
      description: `Updated user ${user.email}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, user, { message: 'User updated.' });
  },

  async setRole(req, res) {
    const { user, previousRole } = await UserService.setRole(
      req.validated.params.id,
      req.validated.body.role,
      req,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'role_change',
      resource: 'user',
      resourceId: user.id,
      description: `Changed role for ${user.email} from ${previousRole} to ${user.role}.`,
      metadata: { previousRole, nextRole: user.role },
    });
    return sendSuccess(res, user, { message: 'User role updated.' });
  },

  async suspend(req, res) {
    const user = await UserService.suspend(
      req.validated.params.id,
      req.validated.body.reason,
      req,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'user',
      resourceId: user.id,
      description: `Suspended user ${user.email}.`,
      metadata: { banned: true, reason: req.validated.body.reason },
    });
    return sendSuccess(res, user, { message: 'User suspended.' });
  },

  async activate(req, res) {
    const user = await UserService.activate(req.validated.params.id, req);
    await recordActivity(req, {
      action: 'update',
      resource: 'user',
      resourceId: user.id,
      description: `Activated user ${user.email}.`,
      metadata: { banned: false },
    });
    return sendSuccess(res, user, { message: 'User activated.' });
  },
};
