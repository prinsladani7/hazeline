import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/index.js';
import { serverConfig } from '../server/config.js';
import {
  createExpiringToken,
  hasPrototypePollutionKey,
  sanitizeText,
  verifyExpiringToken,
} from '../server/security.js';

const app = createApp();

describe('HazeLine security defenses', () => {
  it('strips malicious script tags, null bytes, and inline handlers', () => {
    const dirty =
      '<script>alert(1)</script>Hello\0 onclick=evil() javascript:steal()';
    const clean = sanitizeText(dirty);
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('</script>');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('onclick=');
    expect(clean).not.toContain('\0');
    expect(clean).toContain('Hello');
  });

  it('rejects prototype pollution payloads and duplicate query arrays', async () => {
    expect(hasPrototypePollutionKey(JSON.parse('{"__proto__":{"x":1}}'))).toBe(
      true,
    );

    const polluted = await request(app)
      .post('/api/plan')
      .set('Content-Type', 'application/json')
      .send('{"constructor":{"prototype":{"polluted":true}}}');
    expect(polluted.status).toBe(400);
    expect(polluted.body.error).toContain('unsafe property');

    const hpp = await request(app).get('/api/locations/search?q=Delhi&q=Mumbai');
    expect(hpp.status).toBe(400);
    expect(hpp.body.error).toContain('Duplicate query');
  });

  it('locks down CORS for untrusted external origins and sets security headers', async () => {
    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious-site.example');
    expect(blocked.status).toBe(403);
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();

    const safe = await request(app).get('/api/health');
    expect(safe.status).toBe(200);
    expect(safe.headers['x-powered-by']).toBeUndefined();
    expect(safe.headers['x-content-type-options']).toBe('nosniff');
    expect(safe.headers['permissions-policy']).toContain('geolocation=(self)');
    expect(safe.headers['content-security-policy']).toContain("frame-ancestors 'none'");

    const prevEnv = serverConfig.nodeEnv;
    try {
      serverConfig.nodeEnv = 'production';
      // Same-origin module/stylesheet requests in production must succeed even when ALLOWED_ORIGINS is empty
      const sameOrigin = await request(app)
        .get('/api/health')
        .set('Host', 'localhost:3000')
        .set('Origin', 'http://localhost:3000');
      expect(sameOrigin.status).toBe(200);
      expect(sameOrigin.headers['strict-transport-security']).toBeUndefined();
      expect(sameOrigin.headers['content-security-policy']).not.toContain(
        'upgrade-insecure-requests',
      );

      // HTTPS proxy requests get HSTS + upgrade-insecure-requests
      const httpsReq = await request(app)
        .get('/api/health')
        .set('Host', 'hazeline.example')
        .set('x-forwarded-proto', 'https');
      expect(httpsReq.status).toBe(200);
      expect(httpsReq.headers['strict-transport-security']).toContain('max-age=');
      expect(httpsReq.headers['content-security-policy']).toContain(
        'upgrade-insecure-requests',
      );

      // Cross-origin malicious requests remain blocked in production
      const evilProd = await request(app)
        .get('/api/health')
        .set('Host', 'localhost:3000')
        .set('Origin', 'https://evil-attacker.example');
      expect(evilProd.status).toBe(403);
    } finally {
      serverConfig.nodeEnv = prevEnv;
    }
  });

  it('protects admin routes and creates backups when authorized', async () => {
    const prevAdmin = serverConfig.adminToken;
    try {
      serverConfig.adminToken = '';
      const disabled = await request(app).get('/api/admin/security-status');
      expect(disabled.status).toBe(503);

      serverConfig.adminToken = 'super-secret-admin-test-token';
      const unauth = await request(app).get('/api/admin/security-status');
      expect(unauth.status).toBe(401);

      const authOk = await request(app)
        .get('/api/admin/security-status')
        .set('Authorization', 'Bearer super-secret-admin-test-token');
      expect(authOk.status).toBe(200);
      expect(authOk.body.corsLocked).toBe(true);
      expect(authOk.body.rateLimitingEnabled).toBe(true);

      const backupRes = await request(app)
        .post('/api/admin/backup')
        .set('x-admin-token', 'super-secret-admin-test-token');
      expect(backupRes.status).toBe(200);
      expect(backupRes.body.ok).toBe(true);
      expect(backupRes.body.backup.filename).toMatch(
        /^hazeline-backup-\d{4}-\d{2}-\d{2}\.json$/,
      );
    } finally {
      serverConfig.adminToken = prevAdmin;
    }
  });

  it('verifies HMAC-SHA256 webhook signatures and rejects tampered/stale payloads', async () => {
    const prevWebhook = serverConfig.webhookSecret;
    try {
      serverConfig.webhookSecret = 'webhook-hmac-secret-test';
      const payload = JSON.stringify({
        cityName: 'New Delhi',
        latitude: 28.6139,
        longitude: 77.209,
      });
      const ts = String(Math.floor(Date.now() / 1000));
      const sig =
        'sha256=' +
        crypto
          .createHmac('sha256', serverConfig.webhookSecret)
          .update(`${ts}.${payload}`)
          .digest('hex');

      const badSig = await request(app)
        .post('/api/webhooks/telemetry-refresh')
        .set('Content-Type', 'application/json')
        .set('x-hazeline-timestamp', ts)
        .set('x-hazeline-signature', 'sha256=deadbeef')
        .send(payload);
      expect(badSig.status).toBe(401);

      const staleTs = String(Math.floor(Date.now() / 1000) - 600);
      const staleSig =
        'sha256=' +
        crypto
          .createHmac('sha256', serverConfig.webhookSecret)
          .update(`${staleTs}.${payload}`)
          .digest('hex');
      const staleRes = await request(app)
        .post('/api/webhooks/telemetry-refresh')
        .set('Content-Type', 'application/json')
        .set('x-hazeline-timestamp', staleTs)
        .set('x-hazeline-signature', staleSig)
        .send(payload);
      expect(staleRes.status).toBe(401);

      const validRes = await request(app)
        .post('/api/webhooks/telemetry-refresh')
        .set('Content-Type', 'application/json')
        .set('x-hazeline-timestamp', ts)
        .set('x-hazeline-signature', sig)
        .send(payload);
      expect(validRes.status).toBe(200);
      expect(validRes.body.ok).toBe(true);
    } finally {
      serverConfig.webhookSecret = prevWebhook;
    }
  });

  it('enforces single-use and expiration on signed reset/action tokens', () => {
    const token = createExpiringToken('admin@hazeline.in', 120);
    const first = verifyExpiringToken(token, true);
    expect(first.valid).toBe(true);
    expect(first.subject).toBe('admin@hazeline.in');

    // Replay must fail once consumed
    const replay = verifyExpiringToken(token, true);
    expect(replay.valid).toBe(false);
    expect(replay.reason).toContain('already used');

    // Tampered signature must fail
    const tampered = `${token.slice(0, -3)}xxx`;
    expect(verifyExpiringToken(tampered, false).valid).toBe(false);
  });

  it('keeps API keys and service_role secrets completely out of frontend source', async () => {
    const clientDir = path.resolve(process.cwd(), 'client', 'src');
    const entries = await fs.readdir(clientDir, { recursive: true });
    for (const rel of entries) {
      if (!rel.endsWith('.ts') && !rel.endsWith('.tsx')) continue;
      const content = await fs.readFile(path.join(clientDir, rel), 'utf8');
      expect(content).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
      expect(content).not.toMatch(/lmrxhcsvnonrftshduet\.supabase\.co/);
      expect(content).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
      expect(content).not.toMatch(/eyJhbGciOiJIUzI1NiIs/);
    }
  });
});

