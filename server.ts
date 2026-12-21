import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiRouter } from './src/server/routes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env['PORT'] ?? 3000);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.use('/api', createApiRouter());

  const isProduction =
    process.env['NODE_ENV'] === 'production' ||
    path.basename(__filename) === 'server.mjs';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Works whether executed from project root (server.ts) or bundled inside dist/server.mjs
    const distDir = fs.existsSync(path.join(__dirname, 'index.html'))
      ? __dirname
      : path.resolve(__dirname, 'dist');

    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
      }),
    );

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Whimsy Nails server listening on http://0.0.0.0:${PORT}`);
    if (!process.env['SQL_HOST'] || !process.env['SQL_DB_NAME']) {
      console.warn(
        'Database env vars (SQL_HOST, SQL_DB_NAME, SQL_USER, SQL_PASSWORD) are not configured yet. API routes will return errors until connected to PostgreSQL.',
      );
    }
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start Whimsy Nails server:', err);
  process.exit(1);
});
