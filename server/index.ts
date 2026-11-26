import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { serverConfig } from './config.js';
import { createApiRouter } from './routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          scriptSrc: ["'self'"],
        },
      },
    }),
  );
  app.use(cors());
  app.use(express.json({ limit: '512kb' }));

  app.use('/api', createApiRouter());

  // Serve built Vite SPA when available (dist/server/server -> ../../client)
  const candidateClientDirs = [
    path.resolve(__dirname, '../../client'),
    path.resolve(process.cwd(), 'dist/client'),
  ];
  const clientDistDir = candidateClientDirs.find((dir) =>
    fs.existsSync(path.join(dir, 'index.html')),
  );

  if (clientDistDir) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  // Centralized Express error middleware (malformed JSON 400 + unexpected 500)
  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const syntaxErr = err as { type?: string; status?: number; message?: string };
      if (syntaxErr?.type === 'entity.parse.failed' || syntaxErr?.status === 400) {
        res.status(400).json({
          error: 'Malformed JSON payload in request body.',
        });
        return;
      }
      console.error('[HazeLine] Unhandled server error:', err);
      res.status(500).json({
        error: 'Internal server error while processing your request.',
      });
    },
  );

  return app;
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const app = createApp();
  const server = app.listen(serverConfig.port, () => {
    console.log(
      `[HazeLine] Server listening on http://localhost:${serverConfig.port} (${serverConfig.nodeEnv})`,
    );
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[HazeLine] Port ${serverConfig.port} is already in use. Stop the existing server or set a different PORT in .env.`,
      );
      process.exit(1);
    }
    console.error('[HazeLine] Server failed to start:', err);
    process.exit(1);
  });

  const shutdown = (signal: string) => {
    console.log(`[HazeLine] Received ${signal}, shutting down cleanly...`);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
