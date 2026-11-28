import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../Config/Auth.js';
import { AppError } from '../Utils/AppError.js';
import { paginationMeta } from '../Common/Validate.js';
import { UserRepository } from '../Repository/UserRepository.js';
import { RoleRepository } from '../Repository/RoleRepository.js';
import { ensureFound } from './ActivityLogService.js';

function authHeaders(req) {
  return fromNodeHeaders(req.headers);
}

function mapAuthError(error) {
  if (error instanceof AppError) return error;
  const status = Number(error?.status || error?.statusCode) || 400;
  const message =
    error?.body?.message || error?.message || 'The account operation could not be completed.';
  return new AppError(status >= 400 && status < 600 ? status : 400, message);
}

async function ensureRoleExists(role) {
  const found = await RoleRepository.findByName(role);
  if (!found) throw new AppError(400, 'The selected role does not exist.');
  return found;
}

function actorRoles(actor) {
  return String(actor?.role || '').split(',').map((name) => name.trim()).filter(Boolean);
}

async function ensureRoleAssignable(role, actor) {
  const selected = await ensureRoleExists(role);
  if (actorRoles(actor).includes('super_admin')) return selected;
  const actorRolesInDb = await RoleRepository.findByNames(actorRoles(actor));
  const permissions = new Set(actorRolesInDb.flatMap((item) => item.permissions || []));
  if ((selected.permissions || []).some((permission) => permission === '*' || !permissions.has(permission))) {
    throw new AppError(403, 'You cannot assign a role with permissions you do not have.');
  }
  return selected;
}

// Better Auth validates the role against its own role map when creating users
// or setting roles. PrimeCare supports custom roles, so the role is written
// directly to the user document after Better Auth handles the account itself.
async function writeUserRole(userId, role) {
  const updated = await UserRepository.updateRole(userId, role);
  if (!updated) {
    throw new AppError(404, 'User not found.');
  }
}

export const UserService = {
  async list(filters) {
    const { items, total } = await UserRepository.list(filters, {
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(id) {
    return ensureFound(await UserRepository.findById(id), 'User');
  },

  async create(payload, req) {
    await ensureRoleAssignable(payload.role, req.auth.user);
    try {
      const created = await auth.api.createUser({
        body: {
          email: payload.email,
          password: payload.password,
          name: payload.name,
          data: { phone: payload.phone || '' },
        },
        headers: authHeaders(req),
      });
      const user = created?.user || created;
      if (!user?.id) throw new AppError(500, 'The account could not be created.');
      await writeUserRole(user.id, payload.role);
      return UserService.get(user.id);
    } catch (error) {
      throw mapAuthError(error);
    }
  },

  async update(id, payload, req) {
    const target = ensureFound(await UserRepository.findById(id), 'User');
    const data = {};
    if (payload.name !== undefined) data.name = payload.name;
    if (payload.phone !== undefined) data.phone = payload.phone;
    if (Object.keys(data).length === 0) {
      throw new AppError(400, 'At least one editable field is required.');
    }
    try {
      await auth.api.adminUpdateUser({
        body: { userId: target.id, data },
        headers: authHeaders(req),
      });
      return UserService.get(target.id);
    } catch (error) {
      throw mapAuthError(error);
    }
  },

  async setRole(id, role, req, actor) {
    const target = ensureFound(await UserRepository.findById(id), 'User');
    await ensureRoleAssignable(role, actor);

    if (String(actor.id) === String(target.id) && role !== target.role) {
      throw new AppError(409, 'You cannot change your own role.');
    }
    if (target.role === 'super_admin' && role !== 'super_admin') {
      const activeSuperAdmins = await UserRepository.countActiveByRole('super_admin');
      if (activeSuperAdmins <= 1) {
        throw new AppError(409, 'The last active Super Admin cannot be demoted.');
      }
    }

    try {
      await writeUserRole(target.id, role);
      const updated = await UserService.get(target.id);
      return { user: updated, previousRole: target.role };
    } catch (error) {
      throw mapAuthError(error);
    }
  },

  async suspend(id, reason, req, actor) {
    const target = ensureFound(await UserRepository.findById(id), 'User');
    if (String(actor.id) === String(target.id)) {
      throw new AppError(409, 'You cannot suspend your own account.');
    }
    if (target.role === 'super_admin') {
      const activeSuperAdmins = await UserRepository.countActiveByRole('super_admin');
      if (activeSuperAdmins <= 1) {
        throw new AppError(409, 'The last active Super Admin cannot be suspended.');
      }
    }
    try {
      await auth.api.banUser({
        body: {
          userId: target.id,
          ...(reason ? { banReason: reason } : {}),
        },
        headers: authHeaders(req),
      });
      return UserService.get(target.id);
    } catch (error) {
      throw mapAuthError(error);
    }
  },

  async activate(id, req) {
    const target = ensureFound(await UserRepository.findById(id), 'User');
    try {
      await auth.api.unbanUser({
        body: { userId: target.id },
        headers: authHeaders(req),
      });
      return UserService.get(target.id);
    } catch (error) {
      throw mapAuthError(error);
    }
  },
};
