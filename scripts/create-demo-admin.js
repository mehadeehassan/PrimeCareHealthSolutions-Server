import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertLocalDemoEnvironment } from './demo-safety.js';

const email = 'admin@primecare.test';
const name = 'PrimeCare Demo Super Admin';
const credentialsFile = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/demo-credentials.local.md');
const priorBootstrapSetting = process.env.ALLOW_BOOTSTRAP_SIGNUP;

function credentialsFromMarkdown(markdown) {
  const storedEmail = markdown.match(/^Email:\s*`([^`]+)`$/m)?.[1];
  const password = markdown.match(/^Password:\s*`([^`]+)`$/m)?.[1];
  return storedEmail === email && password ? password : '';
}

function printCredentials(password) {
  console.log('\nLOCAL DEVELOPMENT DEMO SUPER ADMIN');
  console.log(`Email: ${email}`);
  console.log(`Password: ${password}`);
  console.log('Use only with the local development server and database.\n');
}

let disconnectDatabase;
let closeAuthDatabase;

try {
  assertLocalDemoEnvironment();

  const { connectDatabase, disconnectDatabase: disconnect } = await import('../Config/Database.js');
  disconnectDatabase = disconnect;
  await connectDatabase();

  const { RoleService } = await import('../Service/RoleService.js');
  const { UserRepository } = await import('../Repository/UserRepository.js');
  await RoleService.ensureDefaultRoles();

  const existingUser = await UserRepository.findByEmail(email);
  let savedPassword = '';
  let credentialsFileExists = false;
  try {
    const existingCredentials = await readFile(credentialsFile, 'utf8');
    credentialsFileExists = true;
    savedPassword = credentialsFromMarkdown(existingCredentials);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (credentialsFileExists && !savedPassword) {
    throw new Error('The ignored local demo credential file exists but is not valid; no account was changed. Review it manually before retrying.');
  }

  if (existingUser) {
    if (!String(existingUser.role).split(',').map((role) => role.trim()).includes('super_admin')) {
      throw new Error('The demo email already exists without Super Admin access. No account was changed.');
    }
    if (!savedPassword) {
      throw new Error('The demo Super Admin already exists, but its ignored local credential file is missing. Password reset was not attempted.');
    }

    const { auth, closeAuthDatabase: close } = await import('../Config/Auth.js');
    closeAuthDatabase = close;
    const signedIn = await auth.api.signInEmail({ body: { email, password: savedPassword } });
    if (!signedIn?.user?.id) throw new Error('The saved demo password no longer authenticates. No account credentials were changed.');
    printCredentials(savedPassword);
  } else {
    const superAdmins = await UserRepository.countByRole('super_admin');
    if (superAdmins > 0) {
      throw new Error('Another Super Admin already exists. The demo account was not created to avoid changing existing access.');
    }

    const password = savedPassword || randomBytes(30).toString('base64url');
    process.env.ALLOW_BOOTSTRAP_SIGNUP = 'true';
    let authModule;
    try {
      authModule = await import('../Config/Auth.js');
    } finally {
      if (priorBootstrapSetting === undefined) delete process.env.ALLOW_BOOTSTRAP_SIGNUP;
      else process.env.ALLOW_BOOTSTRAP_SIGNUP = priorBootstrapSetting;
    }
    closeAuthDatabase = authModule.closeAuthDatabase;

    const result = await authModule.auth.api.signUpEmail({ body: { email, password, name } });
    const userId = result?.user?.id;
    if (!userId) throw new Error('Better Auth did not return a user ID; no Super Admin role was assigned.');
    await UserRepository.updateUser(userId, { role: 'super_admin', emailVerified: true, banned: false });

    await mkdir(dirname(credentialsFile), { recursive: true });
    const markdown = [
      '# Local PrimeCare Demo Credentials',
      '',
      'Development only. This password is for the localhost demo database and must never be used in production.',
      '',
      `Email: \`${email}\``,
      `Password: \`${password}\``,
      '',
    ].join('\n');
    if (!credentialsFileExists) {
      await writeFile(credentialsFile, markdown, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    }
    printCredentials(password);
  }
} catch (error) {
  console.error(`Demo Super Admin setup failed: ${error?.message || 'Unexpected error.'}`);
  process.exitCode = 1;
} finally {
  if (priorBootstrapSetting === undefined) delete process.env.ALLOW_BOOTSTRAP_SIGNUP;
  else process.env.ALLOW_BOOTSTRAP_SIGNUP = priorBootstrapSetting;
  await disconnectDatabase?.().catch(() => {});
  await closeAuthDatabase?.().catch(() => {});
}
