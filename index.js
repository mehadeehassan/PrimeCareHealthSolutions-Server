// Server entry point: connect to MongoDB, prepare default data, then listen.
import { createServer } from 'node:http';
import { env } from './Config/Env.js';
import { connectDatabase, disconnectDatabase } from './Config/Database.js';
import { RoleService } from './Service/RoleService.js';
import { SettingService } from './Service/SettingService.js';
import { HomepageService } from './Service/HomepageService.js';

async function start() {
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

  const app = createApp();
  const server = createServer(app);

  server.on('error', async (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(
        `Port ${env.port} is already in use. Stop the process using it, or set PORT to another port (for example PORT=5001).`,
      );
    } else {
      console.error('HTTP server failed to start', error);
    }

    try {
      await disconnectDatabase();
      await closeAuthDatabase();
    } catch (cleanupError) {
      console.error('Error cleaning up after server startup failure', cleanupError);
    }
    process.exitCode = 1;
  });

  server.listen(env.port, () => {
    console.log(`PrimeCare API listening on ${env.port}`);
  });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received, shutting down.`);

    server.close(async () => {
      try {
        await disconnectDatabase();
        await closeAuthDatabase();
      } catch (error) {
        console.error('Error during shutdown', error);
      }
      process.exit(0);
    });

    // Do not hang forever on open connections.
    setTimeout(() => process.exit(1), 10000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('Failed to start PrimeCare API', error);
  process.exit(1);
});
