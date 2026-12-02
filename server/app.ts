import express, { Express, NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getStore, initDatabase } from './config/database';
import { attachAuth } from './middleware/authMiddleware';
import { globalErrorHandler } from './middleware/errorHandler';
import { aiRouter } from './routes/aiRoutes';
import { authRouter } from './routes/authRoutes';
import { labRunRouter } from './routes/labRunRoutes';
import { savedRigRouter } from './routes/savedRigRoutes';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
}

export async function createApp(): Promise<Express> {
  await initDatabase();

  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(express.json({ limit: '100kb' }));
  app.use(attachAuth);

  // Health Check
  app.get('/api/health', (_req, res) => {
    const store = getStore();
    res.json({
      ok: true,
      storageMode: store.storageMode,
    });
  });

  // API Routes
  app.use('/api/ai', aiRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/runs', labRunRouter);
  app.use('/api/rigs', savedRigRouter);

  // Return JSON 404 for unknown API endpoints before SPA fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Configure Vite middleware in dev or static files in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  // Global JSON error handler
  app.use(globalErrorHandler);

  return app;
}
