import 'dotenv/config';
import { assertLocalDemoEnvironment } from './demo-safety.js';

const email = 'admin@primecare.test';
const name = 'PrimeCare Development Super Admin';
const password = 'PrimeCareAdmin@123';

function assertSafeTarget() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Refusing to create the development admin unless NODE_ENV=development.');
  }
  const { databaseName } = assertLocalDemoEnvironment();
  if (/test|demo|local|dev/i.test(databaseName) === false) {
    throw new Error('Refusing to write: DATABASE_NAME must clearly identify a local development database.');
  }
  return databaseName;
}

const databaseName = assertSafeTarget();
const { connectDatabase, disconnectDatabase } = await import('../Config/Database.js');
const { RoleService } = await import('../Service/RoleService.js');
const { UserRepository } = await import('../Repository/UserRepository.js');

let closeAuthDatabase;
let httpServer;

try {
  await connectDatabase();
  await RoleService.ensureDefaultRoles();

  let account = await UserRepository.findByEmail(email);
  let authModule;
  if (!account) {
    // Enable sign-up only while initializing Better Auth for this guarded local
    // setup command. Public server configuration remains unchanged.
    process.env.ALLOW_BOOTSTRAP_SIGNUP = 'true';
  }
  try {
    authModule = await import('../Config/Auth.js');
  } finally {
    delete process.env.ALLOW_BOOTSTRAP_SIGNUP;
  }
  closeAuthDatabase = authModule.closeAuthDatabase;

  if (!account) {
    const created = await authModule.auth.api.signUpEmail({
      body: { email, password, name },
    });
    if (!created?.user?.id) throw new Error('Better Auth did not create the account.');
    await UserRepository.updateUser(created.user.id, {
      role: 'super_admin',
      emailVerified: true,
      banned: false,
    });
    account = await UserRepository.findByEmail(email);
    console.log('Admin account created through Better Auth.');
  } else {
    if (!String(account.role).split(',').map((role) => role.trim()).includes('super_admin')) {
      throw new Error('The target email already exists without Super Admin role; refusing to change an existing account.');
    }
    console.log('Admin account already exists; verifying credentials without changing it.');
  }

  const superAdminRole = await (await import('../Repository/RoleRepository.js'))
    .RoleRepository.findByName('super_admin');
  if (!superAdminRole?.permissions?.includes('*')) {
    throw new Error('Super Admin role does not have full permissions.');
  }

  const { createApp } = await import('../app.js');
  const { createServer } = await import('node:http');
  httpServer = createServer(createApp());
  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(0, '127.0.0.1', resolve);
  });
  const address = httpServer.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  // Use Better Auth's typed server API for this local verification. Calling
  // the mounted HTTP handler through a random ephemeral host fails origin
  // validation even though the real configured API origin is trusted.
  const signedIn = await authModule.auth.api.signInEmail({ body: { email, password } });
  const token = signedIn?.token;
  if (!token || signedIn.user?.email !== email) {
    throw new Error('Better Auth sign-in did not return the expected user and session token.');
  }

  const authHeaders = { authorization: `Bearer ${token}` };
  const [meResponse, dashboardResponse, unauthorizedResponse] = await Promise.all([
    fetch(`${baseUrl}/api/v1/admin/me`, { headers: authHeaders }),
    fetch(`${baseUrl}/api/v1/admin/dashboard`, { headers: authHeaders }),
    fetch(`${baseUrl}/api/v1/admin/dashboard`),
  ]);
  const meBody = await meResponse.json().catch(() => ({}));
  if (!meResponse.ok || meBody?.data?.user?.email !== email || !meBody?.data?.session?.id) {
    throw new Error('Authenticated admin session could not access /api/v1/admin/me.');
  }
  if (!dashboardResponse.ok) {
    throw new Error(`Super Admin could not access protected dashboard (${dashboardResponse.status}).`);
  }
  if (unauthorizedResponse.status !== 401) {
    throw new Error(`Unauthenticated dashboard access should return 401, got ${unauthorizedResponse.status}.`);
  }

  const logoutResponse = await fetch(`${baseUrl}/api/v1/admin/logout`, {
    method: 'POST',
    headers: authHeaders,
  });
  if (!logoutResponse.ok) throw new Error(`Logout failed (${logoutResponse.status}).`);
  const afterLogoutResponse = await fetch(`${baseUrl}/api/v1/admin/me`, { headers: authHeaders });
  if (afterLogoutResponse.status !== 401) {
    throw new Error('Session remained valid after logout.');
  }

  console.log(`Database: ${databaseName} (local MongoDB)`);
  console.log(`Admin: ${email} (Super Admin, active)`);
  console.log('Verified: password sign-in, session, protected dashboard, unauthenticated denial, logout.');
} catch (error) {
  console.error(`Local admin setup failed: ${error?.message || 'Unexpected error.'}`);
  process.exitCode = 1;
} finally {
  if (httpServer?.listening) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await disconnectDatabase().catch(() => {});
  await closeAuthDatabase?.().catch(() => {});
}
