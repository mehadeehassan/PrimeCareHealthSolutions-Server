import { AppError } from '../Utils/AppError.js';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  SYSTEM_ROLES,
  isKnownPermission,
} from '../Config/Permissions.js';
import { RoleRepository } from '../Repository/RoleRepository.js';
import { UserRepository } from '../Repository/UserRepository.js';

export const RoleService = {
  async ensureDefaultRoles() {
    // Super Admin is always restored to full access. Admin permissions are only
    // set when the role is first created, so later changes are preserved.
    const existingSuperAdmin = await RoleRepository.findByName('super_admin');
    if (!existingSuperAdmin) {
      await RoleRepository.create({
        name: 'super_admin',
        ...SYSTEM_ROLES.super_admin,
      });
    } else if (!existingSuperAdmin.permissions.includes('*')) {
      await RoleRepository.update('super_admin', { permissions: ['*'] });
    }

    const existingAdmin = await RoleRepository.findByName('admin');
    if (!existingAdmin) {
      await RoleRepository.create({
        name: 'admin',
        ...SYSTEM_ROLES.admin,
        permissions: [...DEFAULT_ADMIN_PERMISSIONS],
      });
    }
  },

  async list() {
    return RoleRepository.list();
  },

  async getByName(name) {
    return ensureRole(await RoleRepository.findByName(name));
  },

  async createRole(payload, actor) {
    const existing = await RoleRepository.findByName(payload.name);
    if (existing) throw new AppError(409, 'A role with this name already exists.');
    validatePermissions(payload.permissions);
    await assertRolePermissionsAllowed(actor, payload.permissions);
    return RoleRepository.create({
      name: payload.name,
      label: payload.label,
      description: payload.description || '',
      permissions: payload.permissions,
      isSystem: false,
      createdBy: actor.id,
      updatedBy: actor.id,
    });
  },

  async updateRole(name, payload, actor) {
    const role = await ensureRole(await RoleRepository.findByName(name));
    if (role.name === 'super_admin' && payload.permissions) {
      throw new AppError(400, 'Super Admin permissions cannot be changed.');
    }
    if (payload.permissions) validatePermissions(payload.permissions);
    await assertRoleCanBeManaged(actor, role);
    if (payload.permissions) await assertRolePermissionsAllowed(actor, payload.permissions);
    const data = { updatedBy: actor.id };
    if (payload.label !== undefined) data.label = payload.label;
    if (payload.description !== undefined) data.description = payload.description;
    if (payload.permissions !== undefined) data.permissions = payload.permissions;
    return RoleRepository.update(name, data);
  },

  async updatePermissions(name, permissions, actor) {
    if (name === 'super_admin') {
      throw new AppError(400, 'Super Admin always has full access.');
    }
    validatePermissions(permissions);
    const role = await ensureRole(await RoleRepository.findByName(name));
    await assertRoleCanBeManaged(actor, role);
    await assertRolePermissionsAllowed(actor, permissions);
    return RoleRepository.update(name, {
      permissions,
      updatedBy: actor.id,
    });
  },

  async deleteRole(name, actor) {
    const role = await ensureRole(await RoleRepository.findByName(name));
    await assertRoleCanBeManaged(actor, role);
    if (role.isSystem) throw new AppError(400, 'System roles cannot be deleted.');
    const assigned = await UserRepository.countByRole(name);
    if (assigned > 0) {
      throw new AppError(409, 'This role is assigned to users and cannot be deleted.');
    }
    await RoleRepository.delete(name);
  },
};

function actorRoles(actor) {
  return String(actor?.role || '').split(',').map((name) => name.trim()).filter(Boolean);
}

async function actorPermissions(actor) {
  if (actorRoles(actor).includes('super_admin')) return ['*'];
  const roles = await RoleRepository.findByNames(actorRoles(actor));
  return [...new Set(roles.flatMap((role) => role.permissions || []))];
}

async function assertRoleCanBeManaged(actor, role) {
  if (actorRoles(actor).includes('super_admin')) return;
  if (actorRoles(actor).includes(role.name)) {
    throw new AppError(403, 'You cannot change a role assigned to your own account.');
  }
  await assertRolePermissionsAllowed(actor, role.permissions || []);
}

async function assertRolePermissionsAllowed(actor, permissions) {
  const allowed = await actorPermissions(actor);
  if (allowed.includes('*')) return;
  if (permissions.some((permission) => permission === '*' || !allowed.includes(permission))) {
    throw new AppError(403, 'You cannot grant permissions you do not have.');
  }
}

function ensureRole(role) {
  if (!role) throw new AppError(404, 'Role not found.');
  return role;
}

function validatePermissions(permissions, { allowWildcard = false } = {}) {
  if (!Array.isArray(permissions) || permissions.length === 0) {
    throw new AppError(400, 'At least one permission is required.');
  }
  const unique = [...new Set(permissions)];
  if (!allowWildcard && unique.includes('*')) {
    throw new AppError(400, 'The wildcard permission is reserved for Super Admin.');
  }
  const unknown = unique.filter((permission) => !isKnownPermission(permission));
  if (unknown.length) {
    throw new AppError(400, `Unknown permission(s): ${unknown.join(', ')}.`);
  }
}
