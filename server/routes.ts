import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { buildRecommendationsAndLedger } from '../shared/impactEngine.js';
import type { PlanResponse } from '../shared/types.js';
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
  getDatabaseStatus,
  getStoredCityHistory,
} from './supabaseStore.js';

const locationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  country: z.string().trim().min(1).max(120).default('India'),
  admin1: z.string().trim().max(120).optional(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  timezone: z.string().trim().max(80).optional(),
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
  adoptedActionIds: z.array(z.string().max(80)).max(30).default([]),
});

const chatRequestSchema = z.object({
  question: z.string().trim().min(2).max(1000),
  location: locationSchema,
  profile: householdProfileSchema,
  adoptedActionIds: z.array(z.string().max(80)).max(30).default([]),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      }),
    )
    .max(10)
    .default([]),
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
      error: 'Valid numeric lat (-90..90) and lon (-180..180) query params are required.',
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
      error: 'Valid numeric lat (-90..90) and lon (-180..180) query params are required.',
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
        database,
      });
    }),
  );

  router.get(
    '/database/status',
    asyncHandler(async (_req, res) => {
      const status = await getDatabaseStatus();
      res.json(status);
    }),
  );

  router.get(
    '/database/history',
    asyncHandler(async (req, res) => {
      const coords = parseCoords(req, res);
      if (!coords) return;
      const name =
        typeof req.query.name === 'string' && req.query.name.trim()
          ? req.query.name.trim().slice(0, 120)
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
    asyncHandler(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
      const locations = await searchLocations(q);
      res.json({ locations });
    }),
  );

  router.get(
    '/locations/reverse',
    asyncHandler(async (req, res) => {
      const coords = parseCoords(req, res);
      if (!coords) return;
      const result = await reverseIndianLocation(coords.lat, coords.lon);
      res.json(result);
    }),
  );

  router.get(
    '/locations/ip',
    asyncHandler(async (req, res) => {
      const forwarded = req.header('x-forwarded-for');
      const clientIp = forwarded || req.ip || req.socket.remoteAddress;
      const result = await detectIndianLocationByIp(clientIp);
      res.json(result);
    }),
  );

  router.get(
    '/timeline',
    asyncHandler(async (req, res) => {
      const coords = parseCoords(req, res);
      if (!coords) return;

      const name =
        typeof req.query.name === 'string' && req.query.name.trim()
          ? req.query.name.trim().slice(0, 120)
          : `City (${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)})`;
      const admin1 =
        typeof req.query.admin1 === 'string' && req.query.admin1.trim()
          ? req.query.admin1.trim().slice(0, 120)
          : undefined;

      const timeline = await fetchWeatherTimeline({
        name,
        country: 'India',
        admin1,
        latitude: coords.lat,
        longitude: coords.lon,
        timezone: 'Asia/Kolkata',
      });
      res.json(timeline);
    }),
  );

  router.get(
    '/air-quality',
    asyncHandler(async (req, res) => {
      const coords = parseCoords(req, res);
      if (!coords) return;

      const name =
        typeof req.query.name === 'string' && req.query.name.trim()
          ? req.query.name.trim().slice(0, 120)
          : `Location (${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)})`;
      const country =
        typeof req.query.country === 'string' && req.query.country.trim()
          ? req.query.country.trim().slice(0, 120)
          : 'India';
      const admin1 =
        typeof req.query.admin1 === 'string' && req.query.admin1.trim()
          ? req.query.admin1.trim().slice(0, 120)
          : undefined;

      const snapshot = await fetchAirQualitySnapshot({
        name,
        country,
        admin1,
        latitude: coords.lat,
        longitude: coords.lon,
      });
      res.json(snapshot);
    }),
  );

  router.post(
    '/plan',
    asyncHandler(async (req, res) => {
      const parsed = planRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid plan request payload',
          details: parsed.error.flatten(),
        });
        return;
      }

      const { location, profile, adoptedActionIds } = parsed.data;
      const overrideKey =
        typeof req.header('x-gemini-api-key') === 'string'
          ? req.header('x-gemini-api-key')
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
    asyncHandler(async (req, res) => {
      const parsed = chatRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid chat request payload',
          details: parsed.error.flatten(),
        });
        return;
      }

      const { question, location, profile, adoptedActionIds, history } =
        parsed.data;
      const overrideKey =
        typeof req.header('x-gemini-api-key') === 'string'
          ? req.header('x-gemini-api-key')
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

  // Explicit 404 JSON for unknown /api/* endpoints
  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return router;
}
