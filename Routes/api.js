// Mounts the public and admin API routers under /api/v1.
import express from 'express';
import { requireAuth } from '../Middleware/RequireAuth.js';
import { publicRouter } from './PublicRoutes.js';
import { adminRouter } from './AdminRoutes.js';

export const apiRouter = express.Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    success: true,
    message: 'PrimeCare API is running.',
    data: { service: 'primecare-backend' },
  });
});

apiRouter.get('/api/v1/health', (_req, res) => {
  res.json({
    success: true,
    message: 'PrimeCare API is running.',
    data: { service: 'primecare-backend' },
  });
});

apiRouter.use('/api/v1', publicRouter);
apiRouter.use('/api/v1/admin', requireAuth, adminRouter);

apiRouter.get('/', (_req, res) => {
  res.send('PrimeCare Health Solutions Server running');
});
