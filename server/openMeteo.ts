import type {
  AirQualitySnapshot,
  HourlyPoint,
  LocationTarget,
} from '../shared/types.js';
import {
  analyzeVentilationWindows,
  classifyInversionRisk,
  classifyPm25,
  classifySourceFingerprint,
} from '../shared/aqi.js';
import { serverConfig } from './config.js';
import { TtlCache } from './cache.js';

export const WINTER_SMOG_PRESETS: LocationTarget[] = [
  {
    name: 'New Delhi',
    country: 'India',
    admin1: 'Delhi',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Lahore',
    country: 'Pakistan',
    admin1: 'Punjab',
    latitude: 31.5497,
    longitude: 74.3436,
    timezone: 'Asia/Karachi',
  },
  {
    name: 'Salt Lake City',
    country: 'United States',
    admin1: 'Utah',
    latitude: 40.7608,
    longitude: -111.891,
    timezone: 'America/Denver',
  },
  {
    name: 'Milan',
    country: 'Italy',
    admin1: 'Lombardy',
    latitude: 45.4642,
    longitude: 9.19,
    timezone: 'Europe/Rome',
  },
  {
    name: 'Krakow',
    country: 'Poland',
    admin1: 'Lesser Poland',
    latitude: 50.0647,
    longitude: 19.945,
    timezone: 'Europe/Warsaw',
  },
  {
    name: 'Ulaanbaatar',
    country: 'Mongolia',
    admin1: 'Ulaanbaatar',
    latitude: 47.9077,
    longitude: 106.8832,
    timezone: 'Asia/Ulaanbaatar',
  },
  {
    name: 'Fairbanks',
    country: 'United States',
    admin1: 'Alaska',
    latitude: 64.8378,
    longitude: -147.7164,
    timezone: 'America/Anchorage',
  },
];

const locationCache = new TtlCache<LocationTarget[]>(
  serverConfig.cacheTtlSeconds,
);
const snapshotCache = new TtlCache<AirQualitySnapshot>(
  serverConfig.cacheTtlSeconds,
);

interface GeocodingApiResult {
  results?: Array<{
    name: string;
    country?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
    timezone?: string;
  }>;
}

interface AirQualityApiResult {
  timezone?: string;
  hourly?: {
    time: string[];
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
    carbon_monoxide?: Array<number | null>;
    us_aqi?: Array<number | null>;
    european_aqi?: Array<number | null>;
  };
}

interface WeatherApiResult {
  hourly?: {
    time: string[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    boundary_layer_height?: Array<number | null>;
  };
}

export async function searchLocations(query: string): Promise<LocationTarget[]> {
  const trimmed = query.trim();
  if (!trimmed) return WINTER_SMOG_PRESETS;

  const cacheKey = trimmed.toLowerCase();
  const cached = locationCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', trimmed);
  url.searchParams.set('count', '6');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  try {
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
    const data = (await res.json()) as GeocodingApiResult;
    const mapped: LocationTarget[] = (data.results ?? []).map((item) => ({
      name: item.name,
      country: item.country ?? 'Unknown',
      admin1: item.admin1,
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone,
    }));

    if (mapped.length > 0) {
      locationCache.set(cacheKey, mapped);
      return mapped;
    }
  } catch {
    // Fall through to local preset matching
  }

  return WINTER_SMOG_PRESETS.filter((preset) =>
    `${preset.name} ${preset.country} ${preset.admin1 ?? ''}`
      .toLowerCase()
      .includes(cacheKey),
  );
}

function buildFallbackSnapshot(location: LocationTarget): AirQualitySnapshot {
  const baseDate = new Date();
  baseDate.setMinutes(0, 0, 0);

  // Use latitude as deterministic seed for realistic winter-smog diurnal profile
  const latSeverity = Math.abs(location.latitude - 30) < 12 ? 145 : 78;
  const hourly: HourlyPoint[] = Array.from({ length: 24 }, (_, idx) => {
    const t = new Date(baseDate.getTime() + idx * 3600_000);
    const hour = t.getHours();
    const isMorningPeak = hour >= 6 && hour <= 10;
    const isEveningPeak = hour >= 18 && hour <= 23;
    const isAfternoonMix = hour >= 12 && hour <= 16;

    const diurnalFactor = isAfternoonMix
      ? 0.56
      : isMorningPeak || isEveningPeak
        ? 1.24
        : 0.95;

    const pm25 = Math.round(latSeverity * diurnalFactor * 10) / 10;
    const pm10 = Math.round(pm25 * 1.55 * 10) / 10;
    const boundaryLayerM = isAfternoonMix
      ? 720
      : isMorningPeak || isEveningPeak
        ? 145
        : 220;
    const windSpeedKmh = isAfternoonMix ? 12.4 : 4.8;
    const category = classifyPm25(pm25);

    return {
      time: t.toISOString().slice(0, 16),
      pm25,
      pm10,
      no2: isEveningPeak ? 64 : isAfternoonMix ? 28 : 42,
      o3: isAfternoonMix ? 48 : 18,
      co: isEveningPeak ? 1280 : 760,
      usAqi: category.aqi,
      europeanAqi: Math.min(100, Math.round(pm25 * 0.8)),
      temperatureC: isAfternoonMix ? 14 : 6,
      humidityPct: isAfternoonMix ? 48 : 78,
      windSpeedKmh,
      boundaryLayerM,
      inversionRisk: classifyInversionRisk(boundaryLayerM, windSpeedKmh),
    };
  });

  const currentPoint = hourly[0]!;
  const { inversionSummary, ventilationWindows } =
    analyzeVentilationWindows(hourly);

  return {
    location,
    source: 'fallback',
    fetchedAt: new Date().toISOString(),
    current: {
      ...currentPoint,
      category: classifyPm25(currentPoint.pm25),
    },
    sourceFingerprint: classifySourceFingerprint(
      currentPoint.pm25,
      currentPoint.pm10,
      currentPoint.no2,
      currentPoint.co,
    ),
    dailyPeakPm25: Math.max(...hourly.map((h) => h.pm25)),
    dailyLowPm25: Math.min(...hourly.map((h) => h.pm25)),
    inversionSummary,
    ventilationWindows,
    hourly,
  };
}

function findCurrentHourIndex(times: string[], timezone?: string): number {
  if (times.length === 0) return 0;
  try {
    const now = new Date();
    const fmt = new Intl.DateTimeFormat('sv-SE', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
    });
    const parts = fmt.format(now).replace(' ', 'T').slice(0, 13);
    const idx = times.findIndex((t) => t.startsWith(parts));
    return idx >= 0 ? idx : 0;
  } catch {
    return 0;
  }
}

export async function fetchAirQualitySnapshot(
  location: LocationTarget,
): Promise<AirQualitySnapshot> {
  const key = `${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`;
  const cached = snapshotCache.get(key);
  if (cached) return cached;

  const aqUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  aqUrl.searchParams.set('latitude', String(location.latitude));
  aqUrl.searchParams.set('longitude', String(location.longitude));
  aqUrl.searchParams.set(
    'hourly',
    'pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,us_aqi,european_aqi',
  );
  aqUrl.searchParams.set('timezone', 'auto');
  aqUrl.searchParams.set('forecast_days', '2');

  const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
  weatherUrl.searchParams.set('latitude', String(location.latitude));
  weatherUrl.searchParams.set('longitude', String(location.longitude));
  weatherUrl.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,wind_speed_10m,boundary_layer_height',
  );
  weatherUrl.searchParams.set('timezone', 'auto');
  weatherUrl.searchParams.set('forecast_days', '2');

  try {
    const [aqRes, weatherRes] = await Promise.all([
      fetch(aqUrl.toString(), { signal: AbortSignal.timeout(6500) }),
      fetch(weatherUrl.toString(), { signal: AbortSignal.timeout(6500) }),
    ]);

    if (!aqRes.ok || !weatherRes.ok) {
      throw new Error(`Open-Meteo HTTP ${aqRes.status}/${weatherRes.status}`);
    }

    const [aqJson, weatherJson] = (await Promise.all([
      aqRes.json(),
      weatherRes.json(),
    ])) as [AirQualityApiResult, WeatherApiResult];

    const aqHourly = aqJson.hourly;
    const weatherHourly = weatherJson.hourly;
    if (!aqHourly?.time?.length || !weatherHourly?.time?.length) {
      throw new Error('Missing hourly arrays in Open-Meteo response');
    }

    // Build weather lookup by timestamp
    const weatherByTime = new Map<
      string,
      {
        temp: number;
        humidity: number;
        wind: number;
        pbl: number;
      }
    >();
    weatherHourly.time.forEach((time, idx) => {
      weatherByTime.set(time, {
        temp: weatherHourly.temperature_2m?.[idx] ?? 8,
        humidity: weatherHourly.relative_humidity_2m?.[idx] ?? 65,
        wind: weatherHourly.wind_speed_10m?.[idx] ?? 8,
        pbl: weatherHourly.boundary_layer_height?.[idx] ?? 350,
      });
    });

    const startIdx = findCurrentHourIndex(
      aqHourly.time,
      aqJson.timezone ?? location.timezone,
    );
    const sliceEnd = Math.min(aqHourly.time.length, startIdx + 24);
    const merged: HourlyPoint[] = [];

    for (let i = startIdx; i < sliceEnd; i++) {
      const time = aqHourly.time[i]!;
      const wx = weatherByTime.get(time) ?? {
        temp: 8,
        humidity: 65,
        wind: 8,
        pbl: 350,
      };
      const pm25 = aqHourly.pm2_5?.[i] ?? 18;
      const pm10 = aqHourly.pm10?.[i] ?? pm25 * 1.5;
      const category = classifyPm25(pm25);

      merged.push({
        time,
        pm25: Math.round(pm25 * 10) / 10,
        pm10: Math.round(pm10 * 10) / 10,
        no2: Math.round((aqHourly.nitrogen_dioxide?.[i] ?? 22) * 10) / 10,
        o3: Math.round((aqHourly.ozone?.[i] ?? 35) * 10) / 10,
        co: Math.round(aqHourly.carbon_monoxide?.[i] ?? 420),
        usAqi: Math.round(aqHourly.us_aqi?.[i] ?? category.aqi),
        europeanAqi: Math.round(aqHourly.european_aqi?.[i] ?? 35),
        temperatureC: Math.round(wx.temp * 10) / 10,
        humidityPct: Math.round(wx.humidity),
        windSpeedKmh: Math.round(wx.wind * 10) / 10,
        boundaryLayerM: Math.round(wx.pbl),
        inversionRisk: classifyInversionRisk(wx.pbl, wx.wind),
      });
    }

    if (merged.length === 0) {
      throw new Error('Empty merged hourly series');
    }

    const currentPoint = merged[0]!;
    const { inversionSummary, ventilationWindows } =
      analyzeVentilationWindows(merged);

    const snapshot: AirQualitySnapshot = {
      location: {
        ...location,
        timezone: aqJson.timezone ?? location.timezone,
      },
      source: 'open-meteo',
      fetchedAt: new Date().toISOString(),
      current: {
        ...currentPoint,
        category: classifyPm25(currentPoint.pm25),
      },
      sourceFingerprint: classifySourceFingerprint(
        currentPoint.pm25,
        currentPoint.pm10,
        currentPoint.no2,
        currentPoint.co,
      ),
      dailyPeakPm25: Math.max(...merged.map((h) => h.pm25)),
      dailyLowPm25: Math.min(...merged.map((h) => h.pm25)),
      inversionSummary,
      ventilationWindows,
      hourly: merged,
    };

    snapshotCache.set(key, snapshot);
    return snapshot;
  } catch {
    return buildFallbackSnapshot(location);
  }
}

