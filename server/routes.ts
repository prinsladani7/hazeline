import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { buildRecommendationsAndLedger } from '../shared/impactEngine.js';
import type { PlanResponse } from '../shared/types.js';
import { createDailyBackupSnapshot } from './backup.js';
import { serverConfig } from './config.js';
import {
  answerAssistantQuestion,
  synthesizeFamilyPlan,
} from './genaiService.js';
import {
  detectIndianLocationByIp,
  fetchAirQualitySnapshot,
  fetchWeatherTimeline,
  reverseIndianLocation,
  searchLocations,
  WINTER_SMOG_PRESETS,
} from './openMeteo.js';
import {
  adminLimiter,
  aiEndpointLimiter,
  geoSearchLimiter,
  requireAdminAuth,
  sanitizeText,
  verifyWebhookSignature,
} from './security.js';
import {
  getDatabaseStatus,
  getStoredCityHistory,
} from './supabaseStore.js';

const locationSchema = z.object({
  name: z
    .string()
    .transform((s) => sanitizeText(s, 120))
    .pipe(z.string().min(1).max(120)),
  country: z
    .string()
    .transform((s) => sanitizeText(s, 120))
    .pipe(z.string().min(1).max(120))
    .default('India'),
  admin1: z
    .string()
    .transform((s) => sanitizeText(s, 120))
    .optional(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  timezone: z
    .string()
    .transform((s) => sanitizeText(s, 80))
    .optional(),
});

const householdProfileSchema = z.object({
  householdSize: z.number().int().min(1).max(15),
  vulnerableGroups: z
    .array(z.enum(['children', 'seniors', 'respiratory', 'outdoor_workers']))
    .max(4),
  housingSeal: z.enum(['drafty', 'standard', 'tight']),
  roomAreaM2: z.number().finite().min(8).max(200),
  ceilingHeightM: z.number().finite().min(2).max(5),
  cookingFuel: z.enum(['gas_lpg', 'induction_electric', 'biomass_wood']),
  hasVentedRangeHood: z.boolean(),
  heatingSource: z.enum([
    'gas_boiler',
    'heat_pump',
    'electric_space',
    'wood_coal',
    'none',
  ]),
  commuteMode: z.enum([
    'gas_car',
    'diesel_car',
    'public_transit',
    'two_wheeler',
    'walk_cycle',
    'remote',
  ]),
  weeklyCommuteKm: z.number().finite().min(0).max(600),
  usesDieselGenerator: z.boolean(),
  burnsGardenWaste: z.boolean(),
  budgetTier: z.enum(['zero_cost', 'low_budget', 'moderate_upgrade']),
  filtrationSetup: z.enum([
    'none',
    'single_hepa',
    'corsi_rosenthal',
    'whole_home_merv13',
  ]),
  outdoorMinutesPerDay: z.number().finite().min(0).max(240).optional(),
  outdoorExertion: z.enum(['light_commute', 'walking', 'cycling_run']).optional(),
  maskType: z.enum(['none', 'surgical_cloth', 'n95_kn95']).optional(),
});

const planRequestSchema = z.object({
  location: locationSchema,
  profile: householdProfileSchema,
  adoptedActionIds: z
    .array(z.string().transform((s) => sanitizeText(s, 80)))
    .max(30)
    .default([]),
});

const chatRequestSchema = z.object({
  question: z
    .string()
    .transform((s) => sanitizeText(s, 1000))
    .pipe(z.string().min(2).max(1000)),
  location: locationSchema,
  profile: householdProfileSchema,
  adoptedActionIds: z
    .array(z.string().transform((s) => sanitizeText(s, 80)))
    .max(30)
    .default([]),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().transform((s) => sanitizeText(s, 2000)),
      }),
    )
    .max(10)
    .default([]),
});

const webhookRefreshSchema = z.object({
  cityName: z
    .string()
    .transform((s) => sanitizeText(s, 120))
    .pipe(z.string().min(1).max(120)),
  latitude: z.number().finite().min(6.4).max(37.6),
  longitude: z.number().finite().min(68.0).max(97.5),
});

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function parseCoords(
  req: Request,
  res: Response,
): { lat: number; lon: number } | null {
  const latRaw = req.query.lat;
  const lonRaw = req.query.lon;
  if (
    typeof latRaw !== 'string' ||
    typeof lonRaw !== 'string' ||
    latRaw.trim() === '' ||
    lonRaw.trim() === ''
  ) {
    res.status(400).json({
      error:
        'Valid numeric lat (-90..90) and lon (-180..180) query params are required.',
    });
    return null;
  }

  const lat = Number(latRaw);
  const lon = Number(lonRaw);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    res.status(400).json({
      error:
        'Valid numeric lat (-90..90) and lon (-180..180) query params are required.',
    });
    return null;
  }

  return { lat, lon };
}

export function createApiRouter(): Router {
  const router = Router();

  router.get(
    '/health',
    asyncHandler(async (_req, res) => {
      const database = await getDatabaseStatus();
      res.json({
        status: 'ok',
        service: 'hazeline-api',
        timestamp: new Date().toISOString(),
        genai: {
          serverKeyConfigured: Boolean(serverConfig.geminiApiKey),
          model: serverConfig.geminiModel,
          supportsSessionKeyHeader: true,
        },
        database: {
          provider: database.provider,
          supabaseConfigured: database.supabaseConfigured,
          storedDailyRows: database.storedDailyRows,
          storedHourlyRows: database.storedHourlyRows,
          lastSyncedAt: database.lastSyncedAt,
        },
      });
    }),
  );

  router.get(
    '/database/status',
    asyncHandler(async (_req, res) => {
      const status = await getDatabaseStatus();
      res.json({
        provider: status.provider,
        supabaseConfigured: status.supabaseConfigured,
        storedDailyRows: status.storedDailyRows,
        storedHourlyRows: status.storedHourlyRows,
        storedCities: status.storedCities,
        lastSyncedAt: status.lastSyncedAt,
      });
    }),
  );

  router.get(
    '/database/history',
    asyncHandler(async (req, res) => {
      const coords = parseCoords(req, res);
      if (!coords) return;
      const name =
        typeof req.query.name === 'string' && sanitizeText(req.query.name, 120)
          ? sanitizeText(req.query.name, 120)
          : `City (${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)})`;
      const history = await getStoredCityHistory({
        name,
        country: 'India',
        latitude: coords.lat,
        longitude: coords.lon,
      });
      res.json(history);
    }),
  );

  router.get('/locations/presets', (_req, res) => {
    res.json({ locations: WINTER_SMOG_PRESETS });
  });

  router.get(
    '/locations/search',
    geoSearchLimiter,
    asyncHandler(async (req, res) => {
      const q =
        typeof req.query.q === 'string' ? sanitizeText(req.query.q, 100) : '';
      const locations = await searchLocations(q);
      res.json({ locations });
    }),
  );

  router.get(
    '/locations/reverse',
    geoSearchLimiter,
    asyncHandler(async (req, res) => {
      const coords = parseCoords(req, res);
      if (!coords) return;
      const result = await reverseIndianLocation(coords.lat, coords.lon);
      res.json(result);
    }),
  );

  router.get(
    '/locations/ip',
    geoSearchLimiter,
    asyncHandler(async (req, res) => {
      const forwarded = req.header('x-forwarded-for');
      const clientIp = forwarded || req.ip || req.socket.remoteAddress;
      const result = await detectIndianLocationByIp(clientIp);
      res.json(result);
    }),
  );

  router.get(
    '/timeline',
    geoSearchLimiter,
    asyncHandler(async (req, res) => {
      const coords = parseCoords(req, res);
      if (!coords) return;

      const rawName =
        typeof req.query.name === 'string' ? sanitizeText(req.query.name, 120) : '';
      const rawAdmin =
        typeof req.query.admin1 === 'string'
          ? sanitizeText(req.query.admin1, 120)
          : '';

      const timeline = await fetchWeatherTimeline({
        name: rawName || `City (${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)})`,
        country: 'India',
        admin1: rawAdmin || undefined,
        latitude: coords.lat,
        longitude: coords.lon,
        timezone: 'Asia/Kolkata',
      });
      res.json(timeline);
    }),
  );

  router.get(
    '/air-quality',
    geoSearchLimiter,
    asyncHandler(async (req, res) => {
      const coords = parseCoords(req, res);
      if (!coords) return;

      const rawName =
        typeof req.query.name === 'string' ? sanitizeText(req.query.name, 120) : '';
      const rawCountry =
        typeof req.query.country === 'string'
          ? sanitizeText(req.query.country, 120)
          : '';
      const rawAdmin =
        typeof req.query.admin1 === 'string'
          ? sanitizeText(req.query.admin1, 120)
          : '';

      const snapshot = await fetchAirQualitySnapshot({
        name: rawName || `Location (${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)})`,
        country: rawCountry || 'India',
        admin1: rawAdmin || undefined,
        latitude: coords.lat,
        longitude: coords.lon,
      });
      res.json(snapshot);
    }),
  );

  router.post(
    '/plan',
    aiEndpointLimiter,
    asyncHandler(async (req, res) => {
      const parsed = planRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid plan request payload',
        });
        return;
      }

      const { location, profile, adoptedActionIds } = parsed.data;
      const overrideKey =
        typeof req.header('x-gemini-api-key') === 'string'
          ? sanitizeText(req.header('x-gemini-api-key')!, 200)
          : undefined;

      const snapshot = await fetchAirQualitySnapshot(location);
      const { audit, recommendations, ledger } = buildRecommendationsAndLedger(
        profile,
        snapshot,
        adoptedActionIds,
      );

      const synthesis = await synthesizeFamilyPlan({
        snapshot,
        profile,
        audit,
        ledger,
        recommendations,
        overrideApiKey: overrideKey,
      });

      const responseBody: PlanResponse = {
        audit,
        ledger,
        recommendations,
        synthesis,
      };

      res.json(responseBody);
    }),
  );

  router.post(
    '/assistant/chat',
    aiEndpointLimiter,
    asyncHandler(async (req, res) => {
      const parsed = chatRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid chat request payload',
        });
        return;
      }

      const { question, location, profile, adoptedActionIds, history } =
        parsed.data;
      const overrideKey =
        typeof req.header('x-gemini-api-key') === 'string'
          ? sanitizeText(req.header('x-gemini-api-key')!, 200)
          : undefined;

      const snapshot = await fetchAirQualitySnapshot(location);
      const { audit, recommendations, ledger } = buildRecommendationsAndLedger(
        profile,
        snapshot,
        adoptedActionIds,
      );

      const answer = await answerAssistantQuestion({
        question,
        history,
        snapshot,
        profile,
        audit,
        ledger,
        recommendations,
        overrideApiKey: overrideKey,
      });

      res.json(answer);
    }),
  );

  // Protected Admin Endpoints (requires HAZELINE_ADMIN_TOKEN)
  router.get(
    '/admin/security-status',
    adminLimiter,
    requireAdminAuth,
    asyncHandler(async (_req, res) => {
      const db = await getDatabaseStatus();
      res.json({
        environment: serverConfig.nodeEnv,
        corsLocked: true,
        rateLimitingEnabled: true,
        rlsExpectedOnSupabase: true,
        webhookVerificationConfigured: Boolean(serverConfig.webhookSecret),
        apiAuthEnabled: Boolean(serverConfig.apiAccessToken),
        database: db,
      });
    }),
  );

  router.post(
    '/admin/backup',
    adminLimiter,
    requireAdminAuth,
    asyncHandler(async (_req, res) => {
      const backup = await createDailyBackupSnapshot();
      res.json({ ok: true, backup });
    }),
  );

  // HMAC-SHA256 Signed Webhook Endpoint
  router.post(
    '/webhooks/telemetry-refresh',
    adminLimiter,
    verifyWebhookSignature,
    asyncHandler(async (req, res) => {
      const parsed = webhookRefreshSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid webhook payload.' });
        return;
      }
      const timeline = await fetchWeatherTimeline({
        name: parsed.data.cityName,
        country: 'India',
        latitude: parsed.data.latitude,
        longitude: parsed.data.longitude,
        timezone: 'Asia/Kolkata',
      });
      res.json({
        ok: true,
        city: timeline.location.name,
        daysSynced: timeline.past30Days.length + timeline.next7Days.length,
      });
    }),
  );

  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return router;
}
