// Express application wiring. The Better Auth handler is mounted before the
// JSON body parser because it reads the raw request body itself.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import { env } from './Config/Env.js';
import { corsOptions } from './Config/Cors.js';
import { auth } from './Config/Auth.js';
import { BODY_SIZE_LIMITS } from './Config/Constants.js';
import { apiLimiter } from './Middleware/RateLimit.js';
import { requireAuth } from './Middleware/RequireAuth.js';
import { requireAuthAdminPermission } from './Middleware/AuthAdminGate.js';
import { sanitizeInput } from './Middleware/SanitizeInput.js';
import { notFoundHandler } from './Middleware/NotFound.js';
import { errorHandler } from './Middleware/ErrorHandler.js';
import { apiRouter } from './Routes/api.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.trustProxy);
  // Escape <, > and & in JSON responses as defence in depth against XSS.
  app.set('json escape', true);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cors(corsOptions));

  // Better Auth's own admin endpoints are powerful. Apply the application's
  // granular permissions before the Better Auth handler sees the request.
  app.all(
    '/api/auth/admin/*splat',
    requireAuth,
    requireAuthAdminPermission,
    toNodeHandler(auth),
  );
  app.all('/api/auth/*splat', toNodeHandler(auth));

  app.use(express.json({ limit: BODY_SIZE_LIMITS.json }));
  app.use(express.urlencoded({ extended: false, limit: BODY_SIZE_LIMITS.urlencoded }));
  app.use(sanitizeInput);

  app.use('/api', apiLimiter);
  app.use('/', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
