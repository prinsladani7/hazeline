import crypto from 'node:crypto';
import type { CorsOptions, CorsOptionsDelegate } from 'cors';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { serverConfig } from './config.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const usedNonces = new Set<string>();

/**
 * Constant-time string comparison safe against timing side-channels.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Strips null bytes, control chars, script tags, and unsafe inline JS protocols.
 */
export function sanitizeText(input: string, maxLength = 1000): string {
  return input
    .replace(/\0/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<\s*\/?\s*script[^>]*>/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/\bon\w+\s*=/gi, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Checks whether a parsed JSON tree contains prototype-pollution keys.
 */
export function hasPrototypePollutionKey(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasPrototypePollutionKey(item, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (
      hasPrototypePollutionKey(
        (value as Record<string, unknown>)[key],
        depth + 1,
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Middleware rejecting prototype pollution keys and HTTP Parameter Pollution arrays.
 */
export function guardAgainstMaliciousInput(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (req.body && hasPrototypePollutionKey(req.body)) {
    res.status(400).json({ error: 'Rejected unsafe property name in request.' });
    return;
  }

  for (const val of Object.values(req.query)) {
    if (Array.isArray(val)) {
      res.status(400).json({ error: 'Duplicate query parameters are not allowed.' });
      return;
    }
  }
  next();
}

/**
 * Returns true when the incoming request arrived over HTTPS (directly or via proxy).
 */
export function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.header('x-forwarded-proto');
  return Boolean(
    proto &&
      proto
        .split(',')
        .some((part) => part.trim().toLowerCase() === 'https'),
  );
}

/**
 * Request-aware locked-down CORS policy:
 * - Always permits same-origin browser requests (e.g. module scripts / CSS with crossorigin on own host)
 * - Permits explicitly configured ALLOWED_ORIGINS (plus local dev ports outside production)
 * - Rejects all untrusted external origins with 403
 */
export function buildCorsOptions(): CorsOptionsDelegate<Request> {
  const devOrigins = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  const allowed = new Set(serverConfig.allowedOrigins);
  if (serverConfig.nodeEnv !== 'production') {
    for (const o of devOrigins) allowed.add(o);
  }

  return (req, callback) => {
    const reqOrigin = req.header('origin');
    const reqHost = (req.get('host') ?? '').toLowerCase();

    const baseOpts: CorsOptions = {
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'x-gemini-api-key',
        'x-admin-token',
        'x-api-token',
        'x-hazeline-signature',
        'x-hazeline-timestamp',
      ],
      credentials: false,
      maxAge: 600,
    };

    // Allow non-CORS / curl / server-to-server requests without Origin header
    if (!reqOrigin) {
      callback(null, { ...baseOpts, origin: true });
      return;
    }

    // Always allow same-origin requests (module scripts, stylesheets, fetch on own host)
    try {
      const parsedOrigin = new URL(reqOrigin);
      if (
        (parsedOrigin.protocol === 'http:' || parsedOrigin.protocol === 'https:') &&
        reqHost &&
        parsedOrigin.host.toLowerCase() === reqHost
      ) {
        callback(null, { ...baseOpts, origin: true });
        return;
      }
    } catch {
      callback(new Error('Origin not allowed by CORS policy'));
      return;
    }

    if (allowed.has(reqOrigin)) {
      callback(null, { ...baseOpts, origin: true });
      return;
    }

    callback(new Error('Origin not allowed by CORS policy'));
  };
}

/**
 * Enforces HTTPS in production behind reverse proxies (skipping localhost healthchecks).
 */
export function enforceHttpsInProduction(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (serverConfig.nodeEnv !== 'production') {
    next();
    return;
  }
  const host = (req.hostname || '').toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1') {
    next();
    return;
  }
  const proto = req.header('x-forwarded-proto');
  if (proto && proto.split(',')[0]?.trim().toLowerCase() === 'http') {
    res.redirect(301, `https://${req.get('host')}${req.originalUrl}`);
    return;
  }
  next();
}

/**
 * Sets additional browser security headers (Permissions-Policy, X-Permitted-Cross-Domain-Policies).
 */
export function extraSecurityHeaders(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)',
  );
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  next();
}

export const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 150,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP. Please slow down.' },
});

export const aiEndpointLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Rate limit reached for AI synthesis. Please wait a few minutes.',
  },
});

export const geoSearchLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many location lookups. Please wait before searching again.',
  },
});

export const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Admin rate limit exceeded.' },
});

/**
 * Optional global API key auth when HAZELINE_API_TOKEN is configured, plus browser same-origin check on writes in prod.
 */
export function requireApiAuthAndOrigin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (req.path === '/health') {
    next();
    return;
  }

  if (serverConfig.apiAccessToken) {
    const authHeader = req.header('authorization') ?? '';
    const bearer = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const token = bearer || req.header('x-api-token')?.trim() || '';
    if (!token || !safeEqual(token, serverConfig.apiAccessToken)) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
  }

  // Cross-origin browser CSRF defense on mutating API calls in production
  if (serverConfig.nodeEnv === 'production' && req.method !== 'GET') {
    const origin = req.header('origin');
    const host = req.get('host');
    if (origin && host) {
      try {
        const parsedOrigin = new URL(origin);
        const allowed = new Set(serverConfig.allowedOrigins);
        if (parsedOrigin.host !== host && !allowed.has(origin)) {
          res.status(403).json({ error: 'Cross-origin request blocked.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
  }

  next();
}

/**
 * Strictly protects admin routes using HAZELINE_ADMIN_TOKEN (fails closed if unconfigured).
 */
export function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!serverConfig.adminToken) {
    res.status(503).json({
      error: 'Admin endpoints are disabled until HAZELINE_ADMIN_TOKEN is configured.',
    });
    return;
  }

  const authHeader = req.header('authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const provided = bearer || req.header('x-admin-token')?.trim() || '';

  if (!provided || !safeEqual(provided, serverConfig.adminToken)) {
    res.status(401).json({ error: 'Unauthorized admin request.' });
    return;
  }

  next();
}

/**
 * Verifies HMAC-SHA256 webhook signatures with 5-minute replay-attack protection.
 */
export function verifyWebhookSignature(
  req: Request & { rawBody?: Buffer },
  res: Response,
  next: NextFunction,
): void {
  if (!serverConfig.webhookSecret) {
    res.status(503).json({
      error: 'Webhook receiver disabled until WEBHOOK_SECRET is configured.',
    });
    return;
  }

  const signature = req.header('x-hazeline-signature')?.trim() || '';
  const timestampStr = req.header('x-hazeline-timestamp')?.trim() || '';
  const tsSeconds = Number(timestampStr);
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (
    !signature.startsWith('sha256=') ||
    !Number.isFinite(tsSeconds) ||
    Math.abs(nowSeconds - tsSeconds) > 300
  ) {
    res.status(401).json({ error: 'Invalid or expired webhook timestamp/signature.' });
    return;
  }

  const payload = req.rawBody
    ? req.rawBody.toString('utf8')
    : JSON.stringify(req.body ?? {});
  const expected =
    'sha256=' +
    crypto
      .createHmac('sha256', serverConfig.webhookSecret)
      .update(`${timestampStr}.${payload}`)
      .digest('hex');

  if (!safeEqual(signature, expected)) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }

  next();
}

/**
 * Creates a signed, single-use, expiring token (e.g. for password reset or admin action links).
 */
export function createExpiringToken(
  subject: string,
  ttlSeconds = 900,
): string {
  const payload = {
    sub: subject,
    exp: Math.floor(Date.now() / 1000) + Math.max(30, ttlSeconds),
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', serverConfig.tokenSigningSecret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verifies an expiring signed token and consumes its single-use nonce (`consume = true`).
 */
export function verifyExpiringToken(
  token: string,
  consume = true,
): { valid: boolean; subject?: string; reason?: string } {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'Malformed token format' };
  }
  const [encoded, sig] = parts as [string, string];
  const expectedSig = crypto
    .createHmac('sha256', serverConfig.tokenSigningSecret)
    .update(encoded)
    .digest('base64url');

  if (!safeEqual(sig, expectedSig)) {
    return { valid: false, reason: 'Invalid token signature' };
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as { sub?: string; exp?: number; jti?: string };
    const now = Math.floor(Date.now() / 1000);
    if (!decoded.exp || now > decoded.exp) {
      return { valid: false, reason: 'Token expired' };
    }
    if (!decoded.jti || usedNonces.has(decoded.jti)) {
      return { valid: false, reason: 'Token already used' };
    }
    if (consume) {
      if (usedNonces.size > 5000) usedNonces.clear();
      usedNonces.add(decoded.jti);
    }
    return { valid: true, subject: decoded.sub };
  } catch {
    return { valid: false, reason: 'Corrupted token payload' };
  }
}

