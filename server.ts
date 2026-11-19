import dotenv from 'dotenv';
import { createApp } from './server/app';
import { closeDatabase } from './server/config/database';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = await createApp();

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[ChemLab 3D] Full-stack server running on http://0.0.0.0:${PORT}`);
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[ChemLab 3D] Received ${signal}, shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[ChemLab 3D] Graceful shutdown timed out; forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    await closeDatabase();
    process.exit(0);
  } catch (error) {
    console.error('[ChemLab 3D] Error during shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
