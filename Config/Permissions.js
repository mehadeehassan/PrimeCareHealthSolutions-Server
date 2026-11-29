// Permission catalogue for the application's own role-based access control.
// The super admin role always receives "*" (all permissions).
// The admin role receives DEFAULT_ADMIN_PERMISSIONS and can be changed later
// through the role-management API.
export const PERMISSIONS = {
  dashboard: ['view'],
  doctors: ['view', 'create', 'update', 'delete', 'publish'],
  departments: ['view', 'create', 'update', 'delete'],
  tests: ['view', 'create', 'update', 'delete', 'publish'],
  testCategories: ['view', 'create', 'update', 'delete'],
  services: ['view', 'create', 'update', 'delete', 'publish'],
  homepage: ['view', 'update'],
  pages: ['view', 'create', 'update', 'delete', 'publish'],
  gallery: ['view', 'create', 'update', 'delete'],
  contactMessages: ['view', 'update', 'delete'],
  faqs: ['view', 'create', 'update', 'delete', 'publish'],
  testimonials: ['view', 'create', 'update', 'delete'],
  translations: ['view', 'update'],
  settings: ['view', 'update'],
  users: ['view', 'create', 'update', 'suspend'],
  roles: ['view', 'create', 'update', 'delete'],
  activityLogs: ['view'],
  uploads: ['create', 'delete'],
};

export const ALL_PERMISSIONS = Object.entries(PERMISSIONS).flatMap(
  ([resource, actions]) => actions.map((action) => `${resource}.${action}`),
);

const ADMIN_EXCLUDED = new Set([
  'settings.update',
  'users.create',
  'users.update',
  'users.suspend',
  'roles.create',
  'roles.update',
  'roles.delete',
]);

export const DEFAULT_ADMIN_PERMISSIONS = ALL_PERMISSIONS.filter(
  (permission) => !ADMIN_EXCLUDED.has(permission),
);

export const SUPER_ADMIN_PERMISSIONS = ['*'];

export const SYSTEM_ROLES = {
  super_admin: {
    label: 'Super Admin',
    description: 'Full access to every part of the system.',
    permissions: SUPER_ADMIN_PERMISSIONS,
    isSystem: true,
  },
  admin: {
    label: 'Admin',
    description: 'Manages content, messages and day-to-day operations.',
    permissions: DEFAULT_ADMIN_PERMISSIONS,
    isSystem: true,
  },
};

export function isKnownPermission(permission) {
  return permission === '*' || ALL_PERMISSIONS.includes(permission);
}
