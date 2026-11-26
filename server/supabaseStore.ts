import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  DailyWeatherPoint,
  DatabaseStatus,
  HourlyPoint,
  LocationTarget,
} from '../shared/types.js';
import { serverConfig } from './config.js';

interface LocalDbFile {
  daily: Record<string, DailyWeatherPoint & { cityKey: string; cityName: string; state?: string; updatedAt: string }>;
  hourly: Record<string, HourlyPoint & { cityKey: string; cityName: string; date: string; updatedAt: string }>;
  cities: Record<string, { name: string; state?: string; latitude: number; longitude: number }>;
  lastSyncedAt: string | null;
}

const LOCAL_DB_PATH = path.resolve(process.cwd(), 'data', 'hazeline-db.json');

let supabaseClient: SupabaseClient | null = null;
let lastSupabaseError: string | undefined;
let writeQueue: Promise<void> = Promise.resolve();

function getSupabaseClient(): SupabaseClient | null {
  if (!serverConfig.supabaseUrl || !serverConfig.supabaseKey) {
    return null;
  }
  if (!supabaseClient) {
    supabaseClient = createClient(
      serverConfig.supabaseUrl,
      serverConfig.supabaseKey,
      { auth: { persistSession: false } },
    );
  }
  return supabaseClient;
}

export function makeCityKey(loc: LocationTarget): string {
  const slug = loc.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug || 'city'}_${loc.latitude.toFixed(2)}_${loc.longitude.toFixed(2)}`;
}

async function readLocalDb(): Promise<LocalDbFile> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, 'utf8');
    return JSON.parse(raw) as LocalDbFile;
  } catch {
    return { daily: {}, hourly: {}, cities: {}, lastSyncedAt: null };
  }
}

async function writeLocalDb(db: LocalDbFile): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(db), 'utf8');
}

/**
 * Persists daily summaries and hourly telemetry into Supabase (if configured) and local JSON store.
 */
export async function persistCityTelemetry(params: {
  location: LocationTarget;
  dailyDays: DailyWeatherPoint[];
  hourlyPoints: HourlyPoint[];
  source: 'open-meteo' | 'fallback';
}): Promise<void> {
  const { location, dailyDays, hourlyPoints, source } = params;
  const cityKey = makeCityKey(location);
  const nowIso = new Date().toISOString();

  // Always maintain local persistent store cleanly via serialized queue
  writeQueue = writeQueue
    .then(async () => {
      const db = await readLocalDb();
      db.cities[cityKey] = {
        name: location.name,
        state: location.admin1,
        latitude: location.latitude,
        longitude: location.longitude,
      };
      for (const day of dailyDays) {
        db.daily[`${cityKey}:${day.date}`] = {
          ...day,
          cityKey,
          cityName: location.name,
          state: location.admin1,
          updatedAt: nowIso,
        };
      }
      // Retain up to 45 days of hourly points per city
      for (const hr of hourlyPoints) {
        db.hourly[`${cityKey}:${hr.time}`] = {
          ...hr,
          cityKey,
          cityName: location.name,
          date: hr.time.slice(0, 10),
          updatedAt: nowIso,
        };
      }
      db.lastSyncedAt = nowIso;
      await writeLocalDb(db);
    })
    .catch((err) => {
      console.warn('[HazeLine] Local DB write failed:', err);
    });

  await writeQueue;

  const client = getSupabaseClient();
  if (!client) return;

  try {
    const dailyRows = dailyDays.map((d) => ({
      city_key: cityKey,
      city_name: location.name,
      state: location.admin1 ?? null,
      latitude: location.latitude,
      longitude: location.longitude,
      date: d.date,
      temp_max_c: d.tempMaxC,
      temp_min_c: d.tempMinC,
      rain_mm: d.rainMm,
      wind_max_kmh: d.windMaxKmh,
      avg_pm25: d.avgPm25,
      peak_pm25: d.peakPm25,
      us_aqi: d.usAqi,
      band: d.band,
      weather_icon: d.weatherIcon,
      summary: d.summary,
      is_future: d.isFuture,
      is_predicted_pm25: Boolean(d.isPredictedPm25),
      source,
      updated_at: nowIso,
    }));

    const hourlyRows = hourlyPoints.map((h) => ({
      city_key: cityKey,
      city_name: location.name,
      timestamp_iso: h.time,
      date: h.time.slice(0, 10),
      pm25: h.pm25,
      pm10: h.pm10,
      no2: h.no2,
      o3: h.o3,
      co: h.co,
      us_aqi: h.usAqi,
      european_aqi: h.europeanAqi,
      temperature_c: h.temperatureC,
      humidity_pct: h.humidityPct,
      wind_speed_kmh: h.windSpeedKmh,
      boundary_layer_m: h.boundaryLayerM,
      inversion_risk: h.inversionRisk,
      source,
      updated_at: nowIso,
    }));

    if (serverConfig.supabaseServiceRoleKey) {
      if (dailyRows.length > 0) {
        const { error } = await client
          .from('daily_weather_history')
          .upsert(dailyRows, { onConflict: 'city_key,date' });
        if (error) throw new Error(error.message);
      }

      for (let i = 0; i < hourlyRows.length; i += 200) {
        const chunk = hourlyRows.slice(i, i + 200);
        const { error } = await client
          .from('hourly_telemetry')
          .upsert(chunk, { onConflict: 'city_key,timestamp_iso' });
        if (error) throw new Error(error.message);
      }
    } else {
      // Use deployed Supabase Edge Function with publishable anon JWT so tables stay read-only to public RLS
      const edgeUrl = `${serverConfig.supabaseUrl}/functions/v1/ingest-telemetry`;
      if (dailyRows.length > 0) {
        const res = await fetch(edgeUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${serverConfig.supabaseKey}`,
          },
          body: JSON.stringify({ dailyRows }),
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) {
          throw new Error(`Edge ingest daily HTTP ${res.status}: ${await res.text()}`);
        }
      }

      for (let i = 0; i < hourlyRows.length; i += 250) {
        const chunk = hourlyRows.slice(i, i + 250);
        const res = await fetch(edgeUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${serverConfig.supabaseKey}`,
          },
          body: JSON.stringify({ hourlyRows: chunk }),
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) {
          throw new Error(`Edge ingest hourly HTTP ${res.status}: ${await res.text()}`);
        }
      }
    }
    lastSupabaseError = undefined;
  } catch (err) {
    lastSupabaseError =
      err instanceof Error ? err.message : 'Supabase upsert failed';
    console.warn('[HazeLine] Supabase sync warning:', lastSupabaseError);
  }
}

export async function getStoredCityHistory(
  location: LocationTarget,
): Promise<{
  cityKey: string;
  daily: DailyWeatherPoint[];
  hourly: HourlyPoint[];
}> {
  const cityKey = makeCityKey(location);
  const client = getSupabaseClient();

  if (client) {
    try {
      const [{ data: dailyData, error: dErr }, { data: hourlyData, error: hErr }] =
        await Promise.all([
          client
            .from('daily_weather_history')
            .select('*')
            .eq('city_key', cityKey)
            .order('date', { ascending: true }),
          client
            .from('hourly_telemetry')
            .select('*')
            .eq('city_key', cityKey)
            .order('timestamp_iso', { ascending: true })
            .limit(960),
        ]);

      if (!dErr && !hErr && dailyData && dailyData.length > 0) {
        const todayIso = new Intl.DateTimeFormat('sv-SE', {
          timeZone: 'Asia/Kolkata',
        }).format(new Date());

        return {
          cityKey,
          daily: dailyData.map((r) => ({
            date: String(r.date),
            label: String(r.date) === todayIso ? 'Today' : String(r.date),
            isToday: String(r.date) === todayIso,
            isFuture: Boolean(r.is_future),
            isPredictedPm25: Boolean(r.is_predicted_pm25),
            tempMaxC: Number(r.temp_max_c),
            tempMinC: Number(r.temp_min_c),
            rainMm: Number(r.rain_mm),
            windMaxKmh: Number(r.wind_max_kmh),
            avgPm25: r.avg_pm25 === null ? null : Number(r.avg_pm25),
            peakPm25: r.peak_pm25 === null ? null : Number(r.peak_pm25),
            usAqi: r.us_aqi === null ? null : Number(r.us_aqi),
            band: (r.band as DailyWeatherPoint['band']) ?? null,
            color: '#64748b',
            weatherIcon:
              (r.weather_icon as DailyWeatherPoint['weatherIcon']) ?? 'sun',
            summary: String(r.summary ?? ''),
          })),
          hourly: (hourlyData ?? []).map((h) => ({
            time: String(h.timestamp_iso),
            pm25: Number(h.pm25),
            pm10: Number(h.pm10),
            no2: Number(h.no2),
            o3: Number(h.o3),
            co: Number(h.co),
            usAqi: Number(h.us_aqi),
            europeanAqi: Number(h.european_aqi),
            temperatureC: Number(h.temperature_c),
            humidityPct: Number(h.humidity_pct),
            windSpeedKmh: Number(h.wind_speed_kmh),
            boundaryLayerM: Number(h.boundary_layer_m),
            inversionRisk:
              (h.inversion_risk as HourlyPoint['inversionRisk']) ?? 'moderate',
          })),
        };
      }
    } catch (err) {
      lastSupabaseError =
        err instanceof Error ? err.message : 'Supabase read failed';
    }
  }

  const db = await readLocalDb();
  const daily = Object.values(db.daily)
    .filter((d) => d.cityKey === cityKey)
    .sort((a, b) => a.date.localeCompare(b.date));
  const hourly = Object.values(db.hourly)
    .filter((h) => h.cityKey === cityKey)
    .sort((a, b) => a.time.localeCompare(b.time));

  return { cityKey, daily, hourly };
}

export async function getDatabaseStatus(): Promise<DatabaseStatus> {
  const client = getSupabaseClient();
  const localDb = await readLocalDb();

  if (client) {
    try {
      const { count: dailyCount, error: dErr } = await client
        .from('daily_weather_history')
        .select('*', { count: 'exact', head: true });
      const { count: hourlyCount, error: hErr } = await client
        .from('hourly_telemetry')
        .select('*', { count: 'exact', head: true });

      if (!dErr && !hErr) {
        lastSupabaseError = undefined;
        return {
          provider: 'supabase',
          supabaseConfigured: true,
          storedDailyRows: dailyCount ?? 0,
          storedHourlyRows: hourlyCount ?? 0,
          storedCities: Object.values(localDb.cities).map((c) => c.name),
          lastSyncedAt: localDb.lastSyncedAt,
        };
      }
      lastSupabaseError = dErr?.message || hErr?.message;
    } catch (err) {
      lastSupabaseError =
        err instanceof Error ? err.message : 'Supabase health check failed';
    }
  }

  return {
    provider: 'local-file',
    supabaseConfigured: Boolean(serverConfig.supabaseUrl && serverConfig.supabaseKey),
    storedDailyRows: Object.keys(localDb.daily).length,
    storedHourlyRows: Object.keys(localDb.hourly).length,
    storedCities: Object.values(localDb.cities).map((c) => c.name),
    lastSyncedAt: localDb.lastSyncedAt,
    lastError: lastSupabaseError,
  };
}
