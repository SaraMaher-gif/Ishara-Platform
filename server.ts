// Entry point mirroring ASP.NET Core Program.cs: Express API + WebSocket Gateway + Vite SPA middleware
import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { ensureSeedData } from './src/db/seed.ts';
import { apiRouter } from './src/server/routes/api.routes.ts';
import { attachRealtimeGateway } from './src/server/ws/realtime.gateway.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env['PORT'] || 3000);
const isProd = process.env['NODE_ENV'] === 'production';

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Trigger idempotent seed lazily on first API request (never block port startup)
  let seeded = false;
  app.use('/api', async (_req, _res, next) => {
    if (!seeded) {
      try {
        await ensureSeedData();
        seeded = true;
      } catch (err) {
        console.error('Deferred seed warning:', err);
      }
    }
    next();
  });

  app.use('/api', apiRouter);

  const server = http.createServer(app);
  attachRealtimeGateway(server);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ishara Hub server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server bootstrap failed:', err);
  process.exit(1);
});
