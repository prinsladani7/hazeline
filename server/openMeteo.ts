import type {
  AirQualitySnapshot,
  DailyWeatherPoint,
  HourlyPoint,
  LocationTarget,
  ReverseLocationResult,
  WeatherTimeline,
} from '../shared/types.js';
import {
  analyzeVentilationWindows,
  classifyInversionRisk,
  classifyPm25,
  classifySourceFingerprint,
} from '../shared/aqi.js';
import { serverConfig } from './config.js';
import { TtlCache } from './cache.js';
import {
  findNearestIndianCity,
  INDIA_EXTENDED_CITIES,
  INDIA_WATCHLIST_CITIES,
  isWithinIndiaBounds,
} from './indiaCities.js';
import {
  getStoredCityHistory,
  persistCityTelemetry,
} from './supabaseStore.js';

export const WINTER_SMOG_PRESETS: LocationTarget[] = INDIA_WATCHLIST_CITIES;

const locationCache = new TtlCache<LocationTarget[]>(
  serverConfig.cacheTtlSeconds,
);
const snapshotCache = new TtlCache<AirQualitySnapshot>(
  serverConfig.cacheTtlSeconds,
);
const timelineCache = new TtlCache<WeatherTimeline>(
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
    sulphur_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
    carbon_monoxide?: Array<number | null>;
    us_aqi?: Array<number | null>;
    european_aqi?: Array<number | null>;
  };
}

interface WeatherApiResult {
  daily?: {
    sunrise?: string[];
    sunset?: string[];
  };
  hourly?: {
    time: string[];
    temperature_2m?: Array<number | null>;
    apparent_temperature?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    wind_direction_10m?: Array<number | null>;
    uv_index?: Array<number | null>;
    visibility?: Array<number | null>;
    surface_pressure?: Array<number | null>;
    cloud_cover?: Array<number | null>;
    precipitation?: Array<number | null>;
    boundary_layer_height?: Array<number | null>;
  };
}

export async function searchLocations(query: string): Promise<LocationTarget[]> {
  const trimmed = query.trim();
  if (!trimmed) return WINTER_SMOG_PRESETS;

  const cacheKey = `in:${trimmed.toLowerCase()}`;
  const cached = locationCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', trimmed);
  url.searchParams.set('count', '8');
  url.searchParams.set('language', 'en');
  url.searchParams.set('countryCode', 'IN');
  url.searchParams.set('format', 'json');

  try {
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
    const data = (await res.json()) as GeocodingApiResult;
    const mapped: LocationTarget[] = (data.results ?? []).map((item) => ({
      name: item.name,
      country: 'India',
      admin1: item.admin1,
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone ?? 'Asia/Kolkata',
    }));

    if (mapped.length > 0) {
      locationCache.set(cacheKey, mapped);
      return mapped;
    }
  } catch {
    // Fall through to local Indian city matching
  }

  const lower = trimmed.toLowerCase();
  return INDIA_EXTENDED_CITIES.filter((preset) =>
    `${preset.name} ${preset.admin1 ?? ''}`.toLowerCase().includes(lower),
  );
}

export async function reverseIndianLocation(
  lat: number,
  lon: number,
): Promise<ReverseLocationResult> {
  if (!isWithinIndiaBounds(lat, lon)) {
    const fallbackCity = INDIA_WATCHLIST_CITIES[0]!;
    return {
      location: fallbackCity,
      insideIndia: false,
      note: 'Detected coordinates are outside India. HazeLine is focused on Indian cities—showing New Delhi.',
    };
  }

  const nearest = findNearestIndianCity(lat, lon);

  try {
    const revUrl = new URL(
      'https://api.bigdatacloud.net/data/reverse-geocode-client',
    );
    revUrl.searchParams.set('latitude', String(lat));
    revUrl.searchParams.set('longitude', String(lon));
    revUrl.searchParams.set('localityLanguage', 'en');

    const res = await fetch(revUrl.toString(), {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryCode?: string;
      };
      if (json.countryCode === 'IN') {
        const rawCity = json.city?.trim() || json.locality?.trim() || '';
        const cleanedCity = rawCity
          .replace(/\s+(Taluka|Tehsil|Sub-?district|Mandal|Urban|Rural)$/i, '')
          .trim();
        const cityName =
          cleanedCity ||
          (nearest.distanceKm <= 40 ? nearest.city.name : 'India Location');
        return {
          location: {
            name: cityName,
            country: 'India',
            admin1: json.principalSubdivision || nearest.city.admin1,
            latitude: lat,
            longitude: lon,
            timezone: 'Asia/Kolkata',
          },
          insideIndia: true,
          note: `📍 GPS detected: ${cityName}${json.principalSubdivision ? `, ${json.principalSubdivision}` : ''}.`,
        };
      }
    }
  } catch {
    // Fall back to nearest major Indian city
  }

  return {
    location: {
      ...nearest.city,
      latitude: lat,
      longitude: lon,
    },
    insideIndia: true,
    note:
      nearest.distanceKm <= 15
        ? `📍 GPS detected near ${nearest.city.name}, ${nearest.city.admin1}.`
        : `📍 GPS coordinates matched (~${nearest.distanceKm} km from ${nearest.city.name}).`,
  };
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) {
    return true;
  }
  const m172 = ip.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

export async function detectIndianLocationByIp(
  rawIp?: string,
): Promise<ReverseLocationResult> {
  const cleanedIp = (rawIp ?? '')
    .split(',')[0]
    ?.trim()
    .replace(/^::ffff:/i, '');

  const ipUrl =
    cleanedIp && !isPrivateOrLocalIp(cleanedIp)
      ? `https://ipwho.is/${encodeURIComponent(cleanedIp)}`
      : 'https://ipwho.is/';

  try {
    const res = await fetch(ipUrl, { signal: AbortSignal.timeout(4000) });
    if (res.ok) {
      const json = (await res.json()) as {
        success?: boolean;
        country_code?: string;
        city?: string;
        region?: string;
        latitude?: number;
        longitude?: number;
      };
      if (
        json.success &&
        json.country_code === 'IN' &&
        typeof json.latitude === 'number' &&
        typeof json.longitude === 'number'
      ) {
        const nearest = findNearestIndianCity(json.latitude, json.longitude);
        const cityName = json.city?.trim() || nearest.city.name;
        return {
          location: {
            name: cityName,
            country: 'India',
            admin1: json.region?.trim() || nearest.city.admin1,
            latitude: json.latitude,
            longitude: json.longitude,
            timezone: 'Asia/Kolkata',
          },
          insideIndia: true,
          note: `🌐 Browser GPS unavailable — auto-detected via network near ${cityName}${json.region ? `, ${json.region}` : ''}.`,
        };
      }
    }
  } catch {
    // Fall through to default Indian city
  }

  return {
    location: INDIA_WATCHLIST_CITIES[0]!,
    insideIndia: true,
    note: 'Showing New Delhi (enable browser location or search your Indian city above).',
  };
}

function buildFallbackSnapshot(location: LocationTarget): AirQualitySnapshot {
  const baseDate = new Date();
  baseDate.setMinutes(0, 0, 0);

  // Generate 25 points spanning 12 previous hours + current hour + 12 next hours
  const latSeverity = Math.abs(location.latitude - 30) < 12 ? 145 : 78;
  const hourly: HourlyPoint[] = Array.from({ length: 25 }, (_, idx) => {
    const offset = idx - 12;
    const t = new Date(baseDate.getTime() + offset * 3600_000);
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
      temperatureC: isAfternoonMix ? 24 : 16,
      apparentTempC: isAfternoonMix ? 23 : 15,
      humidityPct: isAfternoonMix ? 48 : 78,
      windSpeedKmh,
      windDirectionDeg: 25,
      uvIndex: isAfternoonMix ? 4 : 0,
      visibilityKm: isAfternoonMix ? 11.5 : 4.2,
      pressureHpa: 1016,
      cloudCoverPct: isAfternoonMix ? 20 : 48,
      rainMm: 0,
      so2: 9,
      boundaryLayerM,
      inversionRisk: classifyInversionRisk(boundaryLayerM, windSpeedKmh),
    };
  });

  const currentHourIndex = 12;
  const currentPoint = hourly[currentHourIndex]!;
  const { inversionSummary, ventilationWindows } = analyzeVentilationWindows(
    hourly.slice(currentHourIndex),
  );

  return {
    location,
    source: 'fallback',
    fetchedAt: new Date().toISOString(),
    sunriseIso: `${baseDate.toISOString().slice(0, 10)}T07:03`,
    sunsetIso: `${baseDate.toISOString().slice(0, 10)}T17:52`,
    currentHourIndex,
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
      timeZone: timezone || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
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
    'pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide,us_aqi,european_aqi',
  );
  aqUrl.searchParams.set('timezone', 'auto');
  aqUrl.searchParams.set('past_days', '1');
  aqUrl.searchParams.set('forecast_days', '2');

  const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
  weatherUrl.searchParams.set('latitude', String(location.latitude));
  weatherUrl.searchParams.set('longitude', String(location.longitude));
  weatherUrl.searchParams.set(
    'hourly',
    'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,uv_index,visibility,surface_pressure,cloud_cover,precipitation,boundary_layer_height',
  );
  weatherUrl.searchParams.set('daily', 'sunrise,sunset');
  weatherUrl.searchParams.set('timezone', 'auto');
  weatherUrl.searchParams.set('past_days', '1');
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
        apparent: number;
        humidity: number;
        wind: number;
        windDir: number;
        uv: number;
        visKm: number;
        pressure: number;
        clouds: number;
        rainMm: number;
        pbl: number;
      }
    >();
    weatherHourly.time.forEach((time, idx) => {
      const tempVal = weatherHourly.temperature_2m?.[idx] ?? 18;
      weatherByTime.set(time, {
        temp: tempVal,
        apparent: weatherHourly.apparent_temperature?.[idx] ?? tempVal,
        humidity: weatherHourly.relative_humidity_2m?.[idx] ?? 65,
        wind: weatherHourly.wind_speed_10m?.[idx] ?? 8,
        windDir: weatherHourly.wind_direction_10m?.[idx] ?? 25,
        uv: weatherHourly.uv_index?.[idx] ?? 1,
        visKm:
          Math.round(((weatherHourly.visibility?.[idx] ?? 10000) / 1000) * 10) /
          10,
        pressure: Math.round(weatherHourly.surface_pressure?.[idx] ?? 1015),
        clouds: Math.round(weatherHourly.cloud_cover?.[idx] ?? 25),
        rainMm: Math.round((weatherHourly.precipitation?.[idx] ?? 0) * 10) / 10,
        pbl: weatherHourly.boundary_layer_height?.[idx] ?? 350,
      });
    });

    const nowIdx = findCurrentHourIndex(
      aqHourly.time,
      aqJson.timezone ?? location.timezone,
    );
    // Include 12 previous hours + current hour + 12 next hours (up to 25 hourly slots)
    const fromIdx = Math.max(0, nowIdx - 12);
    const toIdx = Math.min(aqHourly.time.length, nowIdx + 13);
    const currentHourIndex = Math.max(0, nowIdx - fromIdx);
    const merged: HourlyPoint[] = [];

    for (let i = fromIdx; i < toIdx; i++) {
      const time = aqHourly.time[i]!;
      const wx = weatherByTime.get(time) ?? {
        temp: 18,
        apparent: 18,
        humidity: 65,
        wind: 8,
        windDir: 25,
        uv: 1,
        visKm: 10,
        pressure: 1015,
        clouds: 25,
        rainMm: 0,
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
        so2: Math.round((aqHourly.sulphur_dioxide?.[i] ?? 8) * 10) / 10,
        o3: Math.round((aqHourly.ozone?.[i] ?? 35) * 10) / 10,
        co: Math.round(aqHourly.carbon_monoxide?.[i] ?? 420),
        usAqi: Math.round(aqHourly.us_aqi?.[i] ?? category.aqi),
        europeanAqi: Math.round(aqHourly.european_aqi?.[i] ?? 35),
        temperatureC: Math.round(wx.temp * 10) / 10,
        apparentTempC: Math.round(wx.apparent * 10) / 10,
        humidityPct: Math.round(wx.humidity),
        windSpeedKmh: Math.round(wx.wind * 10) / 10,
        windDirectionDeg: Math.round(wx.windDir),
        uvIndex: Math.round(wx.uv * 10) / 10,
        visibilityKm: wx.visKm,
        pressureHpa: wx.pressure,
        cloudCoverPct: wx.clouds,
        rainMm: wx.rainMm,
        boundaryLayerM: Math.round(wx.pbl),
        inversionRisk: classifyInversionRisk(wx.pbl, wx.wind),
      });
    }

    if (merged.length === 0) {
      throw new Error('Empty merged hourly series');
    }

    const currentPoint = merged[currentHourIndex] ?? merged[0]!;
    const { inversionSummary, ventilationWindows } = analyzeVentilationWindows(
      merged.slice(currentHourIndex),
    );

    const snapshot: AirQualitySnapshot = {
      location: {
        ...location,
        timezone: aqJson.timezone ?? location.timezone,
      },
      source: 'open-meteo',
      fetchedAt: new Date().toISOString(),
      sunriseIso: weatherJson.daily?.sunrise?.[1] ?? weatherJson.daily?.sunrise?.[0],
      sunsetIso: weatherJson.daily?.sunset?.[1] ?? weatherJson.daily?.sunset?.[0],
      currentHourIndex,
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
    void persistCityTelemetry({
      location: snapshot.location,
      dailyDays: [],
      hourlyPoints: merged,
      source: 'open-meteo',
    });
    return snapshot;
  } catch {
    return buildFallbackSnapshot(location);
  }
}

interface DailyForecastApiResult {
  daily?: {
    time: string[];
    temperature_2m_max?: Array<number | null>;
    temperature_2m_min?: Array<number | null>;
    precipitation_sum?: Array<number | null>;
    wind_speed_10m_max?: Array<number | null>;
  };
  hourly?: {
    time: string[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    boundary_layer_height?: Array<number | null>;
    precipitation?: Array<number | null>;
  };
}

function formatDayLabel(dateIso: string, todayIso: string): string {
  if (dateIso === todayIso) return 'Today';
  const dt = new Date(`${dateIso}T12:00:00Z`);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function deriveWeatherIcon(
  rainMm: number,
  windMaxKmh: number,
  avgPm25: number | null,
): DailyWeatherPoint['weatherIcon'] {
  if (rainMm >= 2) return 'rain';
  if (avgPm25 !== null && avgPm25 >= 65 && windMaxKmh < 12) return 'smog';
  if (windMaxKmh >= 18) return 'wind';
  if (avgPm25 !== null && avgPm25 >= 35) return 'cloud';
  return 'sun';
}

function deriveDaySummary(
  rainMm: number,
  windMaxKmh: number,
  avgPm25: number | null,
): string {
  if (rainMm >= 2) {
    return `Rain washout (${rainMm.toFixed(1)} mm) helps scrub smog out of the air.`;
  }
  if (avgPm25 !== null && avgPm25 >= 90) {
    return `Heavy smog trap (${avgPm25} µg/m³) with calm ${windMaxKmh} km/h winds.`;
  }
  if (windMaxKmh >= 16) {
    return `Breezy dispersion (${windMaxKmh} km/h winds) helps clear street haze.`;
  }
  if (avgPm25 !== null && avgPm25 <= 25) {
    return 'Clean winter air — good conditions for outdoor errands.';
  }
  return 'Moderate winter haze; afternoon hours remain clearest.';
}

function buildTimelineSummary(
  location: LocationTarget,
  source: 'open-meteo' | 'fallback',
  allDays: DailyWeatherPoint[],
  hourlyByDate?: Record<string, HourlyPoint[]>,
): WeatherTimeline {
  const pastDays = allDays.filter((d) => !d.isFuture && !d.isToday);
  const past30Days = pastDays.slice(-30);
  const past7Days = pastDays.slice(-7);
  const next7Days = allDays.filter((d) => d.isToday || d.isFuture).slice(0, 7);

  const monthPmValues = past30Days
    .map((d) => d.avgPm25)
    .filter((v): v is number => v !== null);
  const avgPm25 =
    monthPmValues.length > 0
      ? Math.round(
          (monthPmValues.reduce((a, b) => a + b, 0) / monthPmValues.length) *
            10,
        ) / 10
      : 0;

  const avgTempC =
    past30Days.length > 0
      ? Math.round(
          (past30Days.reduce(
            (s, d) => s + (d.tempMaxC + d.tempMinC) / 2,
            0,
          ) /
            past30Days.length) *
            10,
        ) / 10
      : 20;

  const minTempC =
    past30Days.length > 0
      ? Math.min(...past30Days.map((d) => d.tempMinC))
      : 10;
  const maxTempC =
    past30Days.length > 0
      ? Math.max(...past30Days.map((d) => d.tempMaxC))
      : 28;
  const totalRainMm =
    Math.round(past30Days.reduce((s, d) => s + d.rainMm, 0) * 10) / 10;
  const cleanDaysCount = monthPmValues.filter((v) => v <= 35).length;
  const badSmogDaysCount = monthPmValues.filter((v) => v > 55).length;

  const scoredFuture = [...next7Days].sort(
    (a, b) => (a.avgPm25 ?? 50) - (b.avgPm25 ?? 50),
  );
  const bestDay = scoredFuture[0] ?? next7Days[0];
  const worstDay = scoredFuture[scoredFuture.length - 1] ?? next7Days[0];
  const washoutExpected = next7Days.some((d) => d.rainMm >= 2);

  const headline = washoutExpected
    ? `Rain washout expected around ${next7Days.find((d) => d.rainMm >= 2)?.label ?? 'next week'} — smog should ease.`
    : (worstDay?.avgPm25 ?? 0) >= 85
      ? `Calm winds next week may trap smog around ${worstDay?.label}; plan errands near ${bestDay?.label}.`
      : `Relatively steady dispersion expected over the next 7 days in ${location.name}.`;

  return {
    location,
    source,
    fetchedAt: new Date().toISOString(),
    past7Days,
    past30Days,
    next7Days,
    hourlyByDate,
    monthStats: {
      avgTempC,
      minTempC,
      maxTempC,
      totalRainMm,
      avgPm25,
      cleanDaysCount,
      badSmogDaysCount,
    },
    nextWeekOutlook: {
      headline,
      bestDayLabel: bestDay?.label ?? 'Today',
      worstDayLabel: worstDay?.label ?? 'Today',
      washoutExpected,
    },
  };
}

function buildFallbackTimeline(location: LocationTarget): WeatherTimeline {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const isNorthIndia = location.latitude >= 23.5;
  const basePm = isNorthIndia ? 115 : 46;
  const allDays: DailyWeatherPoint[] = [];
  const hourlyByDate: Record<string, HourlyPoint[]> = {};

  for (let offset = -30; offset <= 6; offset++) {
    const d = new Date(now.getTime() + offset * 86_400_000);
    const date = d.toISOString().slice(0, 10);
    const wave = Math.sin(offset * 0.65);
    const wind = Math.round((10 + wave * 5) * 10) / 10;
    const rain = offset === 3 || offset === -12 ? 5.4 : 0;
    const avgPm = Math.max(
      14,
      Math.round((basePm - wave * 28 - (rain > 0 ? 35 : 0)) * 10) / 10,
    );
    const cat = classifyPm25(avgPm);
    const tempMax = Math.round((isNorthIndia ? 23 : 30) + wave * 2.5);
    const tempMin = Math.round((isNorthIndia ? 10 : 19) + wave * 2.0);

    const dayHours: HourlyPoint[] = Array.from({ length: 24 }, (_, hr) => {
      const hh = String(hr).padStart(2, '0');
      const diurnal = hr >= 12 && hr <= 16 ? 0.65 : hr >= 18 || hr <= 9 ? 1.2 : 0.95;
      const pm = Math.round(avgPm * diurnal * 10) / 10;
      const hrPbl = hr >= 12 && hr <= 16 ? 700 : 170;
      const hrWind = hr >= 12 && hr <= 16 ? wind + 3 : Math.max(3, wind - 3);
      return {
        time: `${date}T${hh}:00`,
        pm25: pm,
        pm10: Math.round(pm * 1.45 * 10) / 10,
        no2: Math.round((hr >= 18 || hr <= 9 ? 48 : 24) * 10) / 10,
        o3: hr >= 12 && hr <= 16 ? 42 : 18,
        co: hr >= 18 ? 980 : 540,
        usAqi: classifyPm25(pm).aqi,
        europeanAqi: Math.min(100, Math.round(pm * 0.7)),
        temperatureC:
          Math.round((tempMin + (tempMax - tempMin) * Math.max(0, Math.sin(((hr - 6) / 24) * Math.PI))) * 10) /
          10,
        humidityPct: hr >= 12 && hr <= 16 ? 48 : 74,
        windSpeedKmh: Math.round(hrWind * 10) / 10,
        boundaryLayerM: hrPbl,
        inversionRisk: classifyInversionRisk(hrPbl, hrWind),
      };
    });
    hourlyByDate[date] = dayHours;

    allDays.push({
      date,
      label: formatDayLabel(date, todayIso),
      isToday: offset === 0,
      isFuture: offset > 0,
      isPredictedPm25: offset >= 5,
      tempMaxC: tempMax,
      tempMinC: tempMin,
      rainMm: rain,
      windMaxKmh: wind,
      avgPm25: avgPm,
      peakPm25: Math.round(avgPm * 1.3),
      usAqi: cat.aqi,
      band: cat.band,
      color: cat.color,
      weatherIcon: deriveWeatherIcon(rain, wind, avgPm),
      summary: deriveDaySummary(rain, wind, avgPm),
    });
  }

  return buildTimelineSummary(location, 'fallback', allDays, hourlyByDate);
}

export async function fetchWeatherTimeline(
  location: LocationTarget,
): Promise<WeatherTimeline> {
  const key = `tl:${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`;
  const cached = timelineCache.get(key);
  if (cached) return cached;

  const wxUrl = new URL('https://api.open-meteo.com/v1/forecast');
  wxUrl.searchParams.set('latitude', String(location.latitude));
  wxUrl.searchParams.set('longitude', String(location.longitude));
  wxUrl.searchParams.set(
    'daily',
    'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max',
  );
  wxUrl.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,wind_speed_10m,boundary_layer_height,precipitation',
  );
  wxUrl.searchParams.set('past_days', '31');
  wxUrl.searchParams.set('forecast_days', '8');
  wxUrl.searchParams.set('timezone', 'Asia/Kolkata');

  const aqUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  aqUrl.searchParams.set('latitude', String(location.latitude));
  aqUrl.searchParams.set('longitude', String(location.longitude));
  aqUrl.searchParams.set(
    'hourly',
    'pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,us_aqi,european_aqi',
  );
  aqUrl.searchParams.set('past_days', '31');
  aqUrl.searchParams.set('forecast_days', '7');
  aqUrl.searchParams.set('timezone', 'Asia/Kolkata');

  try {
    const [wxRes, aqRes] = await Promise.all([
      fetch(wxUrl.toString(), { signal: AbortSignal.timeout(9000) }),
      fetch(aqUrl.toString(), { signal: AbortSignal.timeout(9000) }),
    ]);

    if (!wxRes.ok || !aqRes.ok) {
      throw new Error(`Open-Meteo timeline HTTP ${wxRes.status}/${aqRes.status}`);
    }

    const [wxJson, aqJson] = (await Promise.all([
      wxRes.json(),
      aqRes.json(),
    ])) as [DailyForecastApiResult, AirQualityApiResult];

    const daily = wxJson.daily;
    if (!daily?.time?.length) {
      throw new Error('Missing daily forecast arrays');
    }

    // Build weather lookup per timestamp across all 38 days
    const wxHourlyByTime = new Map<
      string,
      { temp: number; humidity: number; wind: number; pbl: number; rain: number }
    >();
    const wxHourlyTimes = wxJson.hourly?.time ?? [];
    wxHourlyTimes.forEach((time, idx) => {
      wxHourlyByTime.set(time, {
        temp: wxJson.hourly?.temperature_2m?.[idx] ?? 20,
        humidity: wxJson.hourly?.relative_humidity_2m?.[idx] ?? 60,
        wind: wxJson.hourly?.wind_speed_10m?.[idx] ?? 8,
        pbl: wxJson.hourly?.boundary_layer_height?.[idx] ?? 350,
        rain: wxJson.hourly?.precipitation?.[idx] ?? 0,
      });
    });

    // Map AQ hourly timestamps so weather-driven Day 7+ hours (beyond UTC-aligned 7d AQ horizon) extrapolate seamlessly
    const aqTimes = aqJson.hourly?.time ?? [];
    const aqIndexByTime = new Map<string, number>();
    aqTimes.forEach((t, i) => aqIndexByTime.set(t, i));
    const aqPm = aqJson.hourly?.pm2_5 ?? [];
    const nonNullRecent = aqPm
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
      .slice(-120);
    const recentBaselinePm =
      nonNullRecent.length > 0
        ? nonNullRecent.reduce((a, b) => a + b, 0) / nonNullRecent.length
        : 55;

    const hourlyByDate: Record<string, HourlyPoint[]> = {};
    const allHourlyPoints: HourlyPoint[] = [];
    const predictedDayTracker = new Map<string, { total: number; predicted: number }>();

    const timeSeries = wxHourlyTimes.length > 0 ? wxHourlyTimes : aqTimes;
    timeSeries.forEach((iso) => {
      const idx = aqIndexByTime.get(iso) ?? -1;
      const dateKey = iso.slice(0, 10);
      const wx = wxHourlyByTime.get(iso) ?? {
        temp: 20,
        humidity: 60,
        wind: 8,
        pbl: 350,
        rain: 0,
      };
      const rawPm = idx >= 0 ? aqPm[idx] : undefined;
      let pm25: number;
      let isEstimatedHour = false;

      if (typeof rawPm === 'number' && Number.isFinite(rawPm)) {
        pm25 = Math.round(rawPm * 10) / 10;
      } else {
        // Meteorology-driven dispersion estimate for days 6-7 beyond 120h AQ horizon
        isEstimatedHour = true;
        const windFactor = Math.max(0.45, Math.min(1.35, 9 / Math.max(3, wx.wind)));
        const pblFactor = Math.max(0.5, Math.min(1.3, 350 / Math.max(120, wx.pbl)));
        const rainFactor = wx.rain >= 0.3 ? 0.6 : 1.0;
        pm25 =
          Math.round(
            Math.max(8, recentBaselinePm * windFactor * pblFactor * rainFactor) *
              10,
          ) / 10;
      }

      const tracker = predictedDayTracker.get(dateKey) ?? { total: 0, predicted: 0 };
      tracker.total += 1;
      if (isEstimatedHour) tracker.predicted += 1;
      predictedDayTracker.set(dateKey, tracker);

      const rawPm10 = idx >= 0 ? aqJson.hourly?.pm10?.[idx] : undefined;
      const pm10 =
        typeof rawPm10 === 'number' && Number.isFinite(rawPm10)
          ? Math.round(rawPm10 * 10) / 10
          : Math.round(pm25 * 1.45 * 10) / 10;

      const cat = classifyPm25(pm25);
      const rawAqi = idx >= 0 ? aqJson.hourly?.us_aqi?.[idx] : undefined;
      const usAqi =
        typeof rawAqi === 'number' && Number.isFinite(rawAqi)
          ? Math.round(rawAqi)
          : cat.aqi;

      const point: HourlyPoint = {
        time: iso,
        pm25,
        pm10,
        no2: Math.round(((idx >= 0 ? aqJson.hourly?.nitrogen_dioxide?.[idx] : undefined) ?? 26) * 10) / 10,
        o3: Math.round(((idx >= 0 ? aqJson.hourly?.ozone?.[idx] : undefined) ?? 34) * 10) / 10,
        co: Math.round((idx >= 0 ? aqJson.hourly?.carbon_monoxide?.[idx] : undefined) ?? 480),
        usAqi,
        europeanAqi: Math.round((idx >= 0 ? aqJson.hourly?.european_aqi?.[idx] : undefined) ?? 35),
        temperatureC: Math.round(wx.temp * 10) / 10,
        humidityPct: Math.round(wx.humidity),
        windSpeedKmh: Math.round(wx.wind * 10) / 10,
        boundaryLayerM: Math.round(wx.pbl),
        inversionRisk: classifyInversionRisk(wx.pbl, wx.wind),
      };

      allHourlyPoints.push(point);
      if (!hourlyByDate[dateKey]) hourlyByDate[dateKey] = [];
      hourlyByDate[dateKey]!.push(point);
    });

    const todayIso = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Kolkata',
    }).format(new Date());

    const allDays: DailyWeatherPoint[] = daily.time.map((date, idx) => {
      const dayHours = hourlyByDate[date] ?? [];
      const pmList = dayHours.map((h) => h.pm25);
      const avgPm25 =
        pmList.length > 0
          ? Math.round(
              (pmList.reduce((a, b) => a + b, 0) / pmList.length) * 10,
            ) / 10
          : null;
      const peakPm25 =
        pmList.length > 0 ? Math.round(Math.max(...pmList) * 10) / 10 : null;
      const cat = avgPm25 !== null ? classifyPm25(avgPm25) : null;

      const tempMaxC =
        Math.round((daily.temperature_2m_max?.[idx] ?? 24) * 10) / 10;
      const tempMinC =
        Math.round((daily.temperature_2m_min?.[idx] ?? 12) * 10) / 10;
      const rainMm = Math.round((daily.precipitation_sum?.[idx] ?? 0) * 10) / 10;
      const windMaxKmh =
        Math.round((daily.wind_speed_10m_max?.[idx] ?? 8) * 10) / 10;

      const tracker = predictedDayTracker.get(date);
      const isPredictedPm25 = Boolean(
        tracker && tracker.total > 0 && tracker.predicted > tracker.total / 2,
      );

      return {
        date,
        label: formatDayLabel(date, todayIso),
        isToday: date === todayIso,
        isFuture: date > todayIso,
        isPredictedPm25,
        tempMaxC,
        tempMinC,
        rainMm,
        windMaxKmh,
        avgPm25,
        peakPm25,
        usAqi: cat?.aqi ?? null,
        band: cat?.band ?? null,
        color: cat?.color ?? '#64748b',
        weatherIcon: deriveWeatherIcon(rainMm, windMaxKmh, avgPm25),
        summary: deriveDaySummary(rainMm, windMaxKmh, avgPm25),
      };
    });

    const timeline = buildTimelineSummary(
      location,
      'open-meteo',
      allDays,
      hourlyByDate,
    );
    timelineCache.set(key, timeline);
    await persistCityTelemetry({
      location,
      dailyDays: allDays,
      hourlyPoints: allHourlyPoints,
      source: 'open-meteo',
    });
    return timeline;
  } catch {
    const stored = await getStoredCityHistory(location);
    if (stored.daily.length >= 7) {
      const grouped: Record<string, HourlyPoint[]> = {};
      for (const h of stored.hourly) {
        const dKey = h.time.slice(0, 10);
        if (!grouped[dKey]) grouped[dKey] = [];
        grouped[dKey]!.push(h);
      }
      const enrichedDaily = stored.daily.map((d) => ({
        ...d,
        color: d.avgPm25 !== null ? classifyPm25(d.avgPm25).color : d.color,
      }));
      return buildTimelineSummary(location, 'fallback', enrichedDaily, grouped);
    }
    return buildFallbackTimeline(location);
  }
}

