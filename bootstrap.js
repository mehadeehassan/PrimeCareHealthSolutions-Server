// Shared application bootstrap: validates configuration, connects to MongoDB,
// prepares default records, and creates the Express application once per process.
import { env, validateEnv } from './Config/Env.js';
import { connectDatabase } from './Config/Database.js';
import { RoleService } from './Service/RoleService.js';
import { SettingService } from './Service/SettingService.js';
import { HomepageService } from './Service/HomepageService.js';

let appPromise = null;
let closeAuthDbFn = null;

export async function getInitializedApp() {
  if (!appPromise) {
    appPromise = (async () => {
      validateEnv();
      if (env.isProduction && env.allowBootstrapSignup) {
        throw new Error('ALLOW_BOOTSTRAP_SIGNUP must be false in production.');
      }

      await connectDatabase();

      // Idempotent setup. These calls only create data when it is missing.
      await RoleService.ensureDefaultRoles();
      await SettingService.getOrCreate();
      await HomepageService.getOrCreate();

      // Import the app (and Better Auth) after the database is ready so Better
      // Auth creates its indexes against a live connection.
      const [{ createApp }, { closeAuthDatabase }] = await Promise.all([
        import('./app.js'),
        import('./Config/Auth.js'),
      ]);

      closeAuthDbFn = closeAuthDatabase;
      return createApp();
    })().catch((error) => {
      appPromise = null;
      throw error;
    });
  }

  return appPromise;
}

export async function handleRequest(req, res) {
  try {
    const app = await getInitializedApp();
    return app(req, res);
  } catch (error) {
    console.error('Failed to handle request:', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          success: false,
          message: 'Server initialization failed. Check runtime logs and environment variables.',
        }),
      );
    }
  }
}

export async function closeAuthDatabaseConnection() {
  if (closeAuthDbFn) {
    await closeAuthDbFn();
  }
}
