import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { RoleService } from '../Service/RoleService.js';
import { recordActivity } from './ControllerUtils.js';

export const RoleController = {
  async list(_req, res) {
    const roles = await RoleService.list();
    return sendSuccess(res, roles, { message: 'Roles loaded.' });
  },

  async create(req, res) {
    const role = await RoleService.createRole(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'role_change',
      resource: 'role',
      resourceId: String(role._id),
      description: `Created role ${role.name}.`,
      metadata: { permissions: role.permissions },
    });
    return sendCreated(res, role, 'Role created.');
  },

  async update(req, res) {
    const role = await RoleService.updateRole(
      req.validated.params.name,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'role_change',
      resource: 'role',
      resourceId: String(role._id),
      description: `Updated role ${role.name}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, role, { message: 'Role updated.' });
  },

  async updatePermissions(req, res) {
    const role = await RoleService.updatePermissions(
      req.validated.params.name,
      req.validated.body.permissions,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'permission_change',
      resource: 'role',
      resourceId: String(role._id),
      description: `Updated permissions for role ${role.name}.`,
      metadata: { permissions: role.permissions },
    });
    return sendSuccess(res, role, { message: 'Role permissions updated.' });
  },

  async delete(req, res) {
    const role = await RoleService.getByName(req.validated.params.name);
    await RoleService.deleteRole(req.validated.params.name, req.auth.user);
    await recordActivity(req, {
      action: 'delete',
      resource: 'role',
      resourceId: String(role._id),
      description: `Deleted role ${role.name}.`,
    });
    return sendDeleted(res, 'Role deleted.');
  },
};
