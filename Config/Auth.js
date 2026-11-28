// Better Auth configuration. Authentication data is stored through the
// official MongoDB adapter in the same database as the rest of the app.
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from '@better-auth/mongo-adapter';
import { admin, bearer } from 'better-auth/plugins';
import { MongoClient } from 'mongodb';
import { env } from './Env.js';
import { ac, authRoles } from './AccessControl.js';

const authClient = new MongoClient(env.mongodbUrl);
const authDatabase = authClient.db(env.databaseName);

export const auth = betterAuth({
  appName: 'PrimeCare Health Solutions',
  baseURL: env.betterAuthUrl,
  basePath: '/api/auth',
  secret: env.betterAuthSecret,
  database: mongodbAdapter(authDatabase),
  trustedOrigins: env.trustedOrigins,
  emailAndPassword: {
    enabled: true,
    // Public sign-up is disabled. The bootstrap script temporarily enables it
    // to create the first Super Admin, then sets the correct role.
    disableSignUp: !env.allowBootstrapSignup,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  user: {
    additionalFields: {
      phone: {
        type: 'string',
        required: false,
        input: true,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    // Cached cookies can hide a suspension for a few minutes. Keep sessions
    // checked against the database on every request.
    cookieCache: {
      enabled: false,
    },
  },
  advanced: {
    cookiePrefix: 'primecare',
    useSecureCookies: env.isProduction,
    defaultCookieAttributes: {
      httpOnly: true,
      secure: env.isProduction,
      sameSite: 'lax',
      path: '/',
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 8 },
      '/sign-up/email': { window: 60, max: 3 },
      '/request-password-reset': { window: 60, max: 3 },
    },
  },
  plugins: [
    bearer(),
    admin({
      ac,
      roles: authRoles,
      defaultRole: 'admin',
      adminRoles: ['admin', 'super_admin'],
    }),
  ],
});

export async function closeAuthDatabase() {
  await authClient.close();
}
