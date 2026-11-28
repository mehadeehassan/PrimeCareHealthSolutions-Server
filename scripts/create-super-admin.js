// Creates or verifies the first Atlas Super Admin without logging credentials.
// Usage: npm run create-super-admin -- --email=admin@example.com --password-stdin
import 'dotenv/config';
import { parseArgs } from 'node:util';
import { assertAtlasMigrationEnvironment } from './demo-safety.js';

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    password: { type: 'string' },
    'password-stdin': { type: 'boolean', default: false },
    name: { type: 'string' },
  },
});

const email = (values.email || process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
const name = (values.name || process.env.SUPER_ADMIN_NAME || 'PrimeCare Super Admin').trim();
let password = values.password || process.env.SUPER_ADMIN_PASSWORD || '';

if (!password && values['password-stdin']) {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  password = input.replace(/\r?\n$/, '');
}

function reject(message) {
  throw new Error(message);
}

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  reject('Provide a valid email with --email or SUPER_ADMIN_EMAIL.');
}
if (!password || password.length < 8 || password.length > 128) {
  reject('Provide an 8-128 character password through --password-stdin or SUPER_ADMIN_PASSWORD.');
}
if (!name) reject('Provide a non-empty name.');

let disconnectDatabase;
let closeAuthDatabase;
let target;
try {
  target = assertAtlasMigrationEnvironment();
  // Must be set before Better Auth is imported for this one-time bootstrap.
  process.env.ALLOW_BOOTSTRAP_SIGNUP = 'true';

  const database = await import('../Config/Database.js');
  disconnectDatabase = database.disconnectDatabase;
  const connection = await database.connectDatabase();
  if (connection.name !== 'primecare' || connection.name !== target.databaseName) {
    reject('The connected database does not match the explicitly validated Atlas target.');
  }

  const [{ auth, closeAuthDatabase: closeAuth }, { RoleService }, { UserRepository }, { loadPermissions }] = await Promise.all([
    import('../Config/Auth.js'),
    import('../Service/RoleService.js'),
    import('../Repository/UserRepository.js'),
    import('../Middleware/RequirePermission.js'),
  ]);
  closeAuthDatabase = closeAuth;
  await RoleService.ensureDefaultRoles();

  let user = await UserRepository.findByEmail(email);
  let created = false;
  const existingSuperAdminCount = await UserRepository.countByRole('super_admin');

  if (user?.banned) {
    reject('The requested account is suspended; no account status or credentials were changed.');
  }

  if (user) {
    // Authenticate first so an existing account is never promoted based only
    // on an email match, and its password is never reset by this script.
    let signedIn;
    try {
      signedIn = await auth.api.signInEmail({ body: { email, password } });
    } catch {
      reject('The existing account credentials could not be verified; no account was changed.');
    }
    if (!signedIn?.user?.id || signedIn.user.id !== user.id) {
      reject('The existing account login could not be verified; no account was changed.');
    }

    if (user.role !== 'super_admin') {
      if (existingSuperAdminCount > 0) {
        reject('Another Super Admin already exists; the requested account was not promoted.');
      }
      await UserRepository.updateUser(user.id, { role: 'super_admin' });
      user = await UserRepository.findByEmail(email);
    }
  } else {
    if (existingSuperAdminCount > 0) {
      reject('A Super Admin already exists; this script will not create a second one.');
    }

    let signedUp;
    try {
      signedUp = await auth.api.signUpEmail({ body: { email, password, name } });
    } catch {
      reject('Better Auth could not create the account; no credentials were logged.');
    }
    const userId = signedUp?.user?.id;
    if (!userId) reject('Better Auth did not return a user id.');

    const updated = await UserRepository.updateUser(userId, {
      role: 'super_admin',
      emailVerified: true,
      banned: false,
    });
    if (!updated) reject('The new user record could not be assigned the Super Admin role.');
    user = await UserRepository.findByEmail(email);
    created = true;
  }

  if (!user || user.role !== 'super_admin' || user.banned) {
    reject('The account is not an active Super Admin after setup.');
  }

  // Verify login with Better Auth after role assignment. This uses the
  // configured password hash workflow and creates a normal authenticated session.
  let login;
  try {
    login = await auth.api.signInEmail({ body: { email, password } });
  } catch {
    reject('The account was prepared, but Better Auth login verification failed.');
  }
  if (!login?.user?.id || login.user.id !== user.id) {
    reject('Better Auth login verification failed.');
  }

  const permissions = await loadPermissions(login.user);
  if (!permissions.has('*')) reject('The Super Admin role does not have the expected full-access permission.');

  console.log(JSON.stringify({
    provider: 'MongoDB Atlas',
    database: connection.name,
    host: target.host,
    userId: user.id,
    email: user.email,
    role: user.role,
    active: !user.banned,
    loginVerified: true,
    fullAdminPermission: permissions.has('*'),
    created,
  }, null, 2));
} catch (error) {
  const safeMessage = target
    ? (error?.message || 'Super Admin setup failed; sensitive details were suppressed.')
    : (error?.message || 'Atlas target validation failed.');
  console.error(`Super Admin setup failed safely: ${safeMessage}`);
  process.exitCode = 1;
} finally {
  delete process.env.ALLOW_BOOTSTRAP_SIGNUP;
  await disconnectDatabase?.().catch(() => {});
  await closeAuthDatabase?.().catch(() => {});
  password = '';
}
