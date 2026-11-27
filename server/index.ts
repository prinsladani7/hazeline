import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { scheduleDailyBackups } from './backup.js';
import { serverConfig } from './config.js';
import { createApiRouter } from './routes.js';
import {
  buildCorsOptions,
  enforceHttpsInProduction,
  extraSecurityHeaders,
  globalApiLimiter,
  guardAgainstMaliciousInput,
  isHttpsRequest,
  requireApiAuthAndOrigin,
} from './security.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(enforceHttpsInProduction);
  app.use(extraSecurityHeaders);

  const baseCspDirectives = {
    defaultSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
    imgSrc: ["'self'", 'data:'],
    connectSrc: ["'self'"],
    scriptSrc: ["'self'"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
  };

  // Enforce HSTS and upgrade-insecure-requests only over real HTTPS connections
  // so local plain-HTTP production runs (e.g. start.exe on http://localhost:3000) never fail asset loads.
  const httpsHelmet = helmet({
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    contentSecurityPolicy: {
      directives: { ...baseCspDirectives, upgradeInsecureRequests: [] },
    },
  });
  const httpHelmet = helmet({
    hsts: false,
    contentSecurityPolicy: {
      directives: { ...baseCspDirectives, upgradeInsecureRequests: null },
    },
  });

  app.use((req, res, next) => {
    const useHttpsHardening =
      serverConfig.nodeEnv === 'production' && isHttpsRequest(req);
    (useHttpsHardening ? httpsHelmet : httpHelmet)(req, res, next);
  });

  app.use(cors(buildCorsOptions()));
  app.use(
    express.json({
      limit: '100kb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );
  app.use(guardAgainstMaliciousInput);

  app.use('/api', globalApiLimiter, requireApiAuthAndOrigin, createApiRouter());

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

  // Centralized Express error middleware (never exposes stack traces)
  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const errObj = err as { type?: string; status?: number; message?: string };
      if (errObj?.message === 'Origin not allowed by CORS policy') {
        res.status(403).json({ error: 'Cross-origin request denied.' });
        return;
      }
      if (errObj?.type === 'entity.parse.failed' || errObj?.status === 400) {
        res.status(400).json({
          error: 'Malformed JSON payload in request body.',
        });
        return;
      }
      if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
        res.status(413).json({
          error: 'Request payload too large.',
        });
        return;
      }
      console.error('[HazeLine] Unhandled server error:', errObj?.message ?? err);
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
  const backupTimer = scheduleDailyBackups();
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
    console.error('[HazeLine] Server failed to start:', err.message);
    process.exit(1);
  });

  const shutdown = (signal: string) => {
    console.log(`[HazeLine] Received ${signal}, shutting down cleanly...`);
    clearInterval(backupTimer);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
