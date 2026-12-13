import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/app';

const PORT = 3000;

async function startServer() {
  const app = createApiApp();

  // ============================================================
  // VITE MIDDLEWARE (DEV) OR STATIC BUILD (PROD)
  // ============================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LELO JI CAKE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
