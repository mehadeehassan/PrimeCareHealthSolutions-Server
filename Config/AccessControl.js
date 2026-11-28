// Better Auth access-control roles. These roles only decide whether Better
// Auth's own /api/auth/admin/* endpoints may be used. PrimeCare's module
// permissions are enforced separately in Middleware/RequirePermission.js.
import { createAccessControl } from 'better-auth/plugins/access';
import { adminAc, defaultStatements } from 'better-auth/plugins/admin/access';

const contentActions = ['view', 'create', 'update', 'delete', 'publish'];

const statement = {
  ...defaultStatements,
  dashboard: ['view'],
  doctors: contentActions,
  departments: contentActions,
  tests: contentActions,
  testCategories: contentActions,
  services: contentActions,
  homepage: ['view', 'update'],
  pages: contentActions,
  gallery: contentActions,
  contactMessages: ['view', 'update', 'delete'],
  faqs: contentActions,
  testimonials: contentActions,
  settings: ['view', 'update'],
  users: ['view', 'create', 'update', 'suspend'],
  roles: ['view', 'create', 'update', 'delete'],
  activityLogs: ['view'],
  uploads: ['create', 'delete'],
};

export const ac = createAccessControl(statement);

const allStatements = {
  ...adminAc.statements,
  dashboard: ['view'],
  doctors: contentActions,
  departments: contentActions,
  tests: contentActions,
  testCategories: contentActions,
  services: contentActions,
  homepage: ['view', 'update'],
  pages: contentActions,
  gallery: contentActions,
  contactMessages: ['view', 'update', 'delete'],
  faqs: contentActions,
  testimonials: contentActions,
  settings: ['view', 'update'],
  users: ['view', 'create', 'update', 'suspend'],
  roles: ['view', 'create', 'update', 'delete'],
  activityLogs: ['view'],
  uploads: ['create', 'delete'],
};

export const authRoles = {
  super_admin: ac.newRole(allStatements),
  admin: ac.newRole(allStatements),
};
