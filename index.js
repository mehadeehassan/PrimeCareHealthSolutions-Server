// Server entry point: supports both standalone HTTP server startup and
// serverless invocation on platforms such as Vercel.
import { realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { env } from './Config/Env.js';
import { disconnectDatabase } from './Config/Database.js';
import { closeAuthDatabaseConnection, getInitializedApp, handleRequest } from './bootstrap.js';

export default handleRequest;

async function start() {
  const app = await getInitializedApp();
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
      await closeAuthDatabaseConnection();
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
        await closeAuthDatabaseConnection();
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

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (!process.env.VERCEL && isMainModule()) {
  start().catch((error) => {
    console.error('Failed to start PrimeCare API', error);
    process.exit(1);
  });
}
