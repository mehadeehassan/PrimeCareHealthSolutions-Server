import { hasPermission, loadPermissions } from './RequirePermission.js';

// Better Auth exposes its own /api/auth/admin/* endpoints. This gate applies
// PrimeCare's granular permissions before those endpoints run. Unknown admin
// endpoints are denied by default.
const rules = [
  { path: '/list-users', permission: 'users.view' },
  { path: '/get-user', permission: 'users.view' },
  { path: '/list-user-sessions', permission: 'users.view' },
  { path: '/has-permission', permission: 'users.view' },
  { path: '/create-user', permission: 'users.create' },
  { path: '/update-user', permission: 'users.update' },
  { path: '/set-user-password', permission: 'users.update' },
  { path: '/set-user-email', permission: 'users.update' },
  { path: '/set-user-phone', permission: 'users.update' },
  { path: '/set-role', permission: 'users.update' },
  { path: '/ban-user', permission: 'users.suspend' },
  { path: '/unban-user', permission: 'users.suspend' },
  { path: '/revoke-user-session', permission: 'users.update' },
  { path: '/revoke-user-sessions', permission: 'users.update' },
];

export async function requireAuthAdminPermission(req, res, next) {
  // This middleware is mounted directly on the full path, so strip the
  // Better Auth admin prefix before matching the endpoint rules.
  const path =
    req.path.replace(/^\/api\/auth\/admin/, '').replace(/\/+$/, '') || '/';
  const rule = rules.find((entry) => entry.path === path);

  // Impersonation and hard-deletion are intentionally not supported by this
  // application. Block them even for users who can otherwise manage accounts.
  if (!rule) {
    return res.status(403).json({
      success: false,
      message: 'This account-management action is not available.',
    });
  }

  try {
    const permissions = await loadPermissions(req.auth.user);
    if (!hasPermission(permissions, [rule.permission])) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action.',
      });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
