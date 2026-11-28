import { Role } from '../Models/RoleModel.js';

function roleNamesFromUser(user) {
  return String(user?.role || '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

export async function loadPermissions(user) {
  const names = roleNamesFromUser(user);
  if (!names.length) return new Set();
  const roles = await Role.find({ name: { $in: names } }).lean();
  return new Set(roles.flatMap((role) => role.permissions || []));
}

export function hasPermission(permissions, required) {
  if (permissions.has('*')) return true;
  return required.every((permission) => permissions.has(permission));
}

// Usage: requirePermission('doctors.create') or requirePermission('doctors.view', 'doctors.update')
export function requirePermission(...required) {
  return async (req, res, next) => {
    if (!req.auth?.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    try {
      const permissions = await loadPermissions(req.auth.user);
      if (!hasPermission(permissions, required)) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to perform this action.',
        });
      }
      req.permissions = permissions;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
