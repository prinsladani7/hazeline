# HazeLine Security Hardening Checklist

This document maps all 15 security controls implemented in HazeLine.

| # | Control | Implementation |
| :-: | :--- | :--- |
| 01 | **API Keys Out Of Frontend** | Zero secrets or `VITE_*` keys in `client/`. All server secrets live strictly in `.env` (`server/config.ts`). |
| 02 | **`.env` In `.gitignore`** | `.env`, `.env.local`, `.env.*.local`, and `data/` are excluded in `.gitignore`. |
| 03 | **Supabase RLS On** | `ENABLE ROW LEVEL SECURITY` enabled on `public.daily_weather_history` and `public.hourly_telemetry` with read-only `SELECT` policies; writes execute server-side via `service_role` or the strict `ingest-telemetry` Edge Function. |
| 04 | **Auth On Every Route** | Optional global bearer/API token (`HAZELINE_API_TOKEN`) + browser same-origin enforcement on mutating API calls in production (`requireApiAuthAndOrigin`). |
| 05 | **Rate Limiting** | Tiered `express-rate-limit` limiters (`globalApiLimiter`, `aiEndpointLimiter`, `geoSearchLimiter`, `adminLimiter`). |
| 06 | **Input Validation & XSS/Pollution Defense** | Zod schema validation + `sanitizeText` (strips `<script>`, `javascript:`, `on*=`, null bytes) + `guardAgainstMaliciousInput` (blocks `__proto__`/`constructor`/`prototype` & duplicate query arrays) + `100kb` JSON limit. |
| 07 | **HTTPS Everywhere** | Production `enforceHttpsInProduction` 301 redirect + Helmet HSTS (`preload`) + `upgrade-insecure-requests` CSP + `frameAncestors: ['none']` + `Permissions-Policy`. |
| 08 | **CORS Locked Down** | Explicit origin allowlist (`ALLOWED_ORIGINS`) via `buildCorsOptions()`—never wildcard `*`. |
| 09 | **Webhook Signatures Checked** | `POST /api/webhooks/telemetry-refresh` verifies HMAC-SHA256 (`x-hazeline-signature`) + 5-minute replay window (`x-hazeline-timestamp`) using `crypto.timingSafeEqual`. |
| 10 | **No Stack Traces In Errors** | Centralized Express error handler in `server/index.ts` returns sanitized JSON messages only. |
| 11 | **`npm audit` Before Deploy** | Audited and patched (`zod@^4.6.7`, `vitest@^5.1.2`) to `0 vulnerabilities`; enforced in `.github/workflows/security.yml`. |
| 12 | **Admin Routes Protected** | `/api/admin/security-status` and `/api/admin/backup` require `HAZELINE_ADMIN_TOKEN` via `timingSafeEqual` and fail closed (`503`/`401`). |
| 13 | **Expiring Reset / Action Tokens** | `createExpiringToken` & `verifyExpiringToken` in `server/security.ts` enforce HMAC-SHA256 signatures, short TTL, and single-use nonce consumption. |
| 14 | **2FA On GitHub & Hosting** | Enable hardware/TOTP 2FA on GitHub, Supabase, and Render/Vercel accounts; rotate secrets regularly and never commit `.env`. |
| 15 | **Daily Backups** | Automated daily JSON snapshot scheduler in `server/backup.ts` (`data/backups/hazeline-backup-YYYY-MM-DD.json`) with configurable `BACKUP_RETENTION_DAYS=14` plus Supabase cloud retention. |

