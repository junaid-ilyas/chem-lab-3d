import express, { Express } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase } from './config/database';
import { attachAuth } from './middleware/authMiddleware';
import { aiRouter } from './routes/aiRoutes';
import { authRouter } from './routes/authRoutes';
import { labRunRouter } from './routes/labRunRoutes';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export async function createApp(): Promise<Express> {
  await initDatabase();

  const app = express();
  app.use(express.json());
  app.use(attachAuth);

  // API Routes
  app.use('/api/ai', aiRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/runs', labRunRouter);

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

  return app;
}
