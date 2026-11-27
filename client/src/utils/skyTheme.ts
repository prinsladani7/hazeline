export type TimeOfDayPhase = 'morning' | 'afternoon' | 'evening' | 'night';
export type SkyMode = 'auto' | TimeOfDayPhase;

export interface SkyAtmosphereState {
  phase: TimeOfDayPhase;
  cloudDensity: number; // 0.12 (clean sky) to 0.95 (heavy overcast/rain)
  fogIntensity: number; // 0 (no fog) to 0.88 (dense winter smog/fog)
  isWinter: boolean;
  isRaining: boolean;
  windFactor: number;
}

export interface SkyThemeDescriptor {
  phase: TimeOfDayPhase;
  label: string;
  greeting: string;
  emoji: string;
  badgeText: string;
  airGuidance: string;
  isDarkSurface: boolean;
}

/**
 * Returns current hour (0-23) and formatted clock string in Asia/Kolkata (IST).
 */
export function getIstClockInfo(now: Date = new Date()): {
  hour: number;
  clockLabel: string;
} {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(now);
  const parsedHour = Number.parseInt(hourStr, 10);
  const hour = Number.isFinite(parsedHour) ? parsedHour % 24 : now.getHours();

  const clockLabel = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(now);

  return { hour, clockLabel: `${clockLabel} IST` };
}

/**
 * Resolves the meteorological time-of-day phase for an IST hour:
 * - 05:00..11:59 -> morning
 * - 12:00..16:59 -> afternoon
 * - 17:00..19:59 -> evening
 * - 20:00..04:59 -> night
 */
export function resolvePhaseFromHour(hour: number): TimeOfDayPhase {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

export function getSkyThemeDescriptor(
  mode: SkyMode,
  now: Date = new Date(),
): SkyThemeDescriptor {
  const { hour } = getIstClockInfo(now);
  const phase: TimeOfDayPhase =
    mode === 'auto' ? resolvePhaseFromHour(hour) : mode;

  switch (phase) {
    case 'morning':
      return {
        phase,
        label: 'Morning Dawn',
        greeting: 'Good Morning',
        emoji: '🌅',
        badgeText: 'Sunrise & Morning Haze',
        airGuidance:
          'Overnight cold air still sits low near roads — check hourly PM2.5 before a morning walk.',
        isDarkSurface: false,
      };
    case 'afternoon':
      return {
        phase,
        label: 'Afternoon Sky',
        greeting: 'Good Afternoon',
        emoji: '☀️',
        badgeText: 'Warmth & Peak Dispersion',
        airGuidance:
          'Sun warmth lifts the mixing layer — midday hours are typically India’s best window to air out rooms.',
        isDarkSurface: false,
      };
    case 'evening':
      return {
        phase,
        label: 'Sunset Dusk',
        greeting: 'Good Evening',
        emoji: '🌇',
        badgeText: 'Dusk Cooling & Commute',
        airGuidance:
          'Temperatures drop quickly after sunset, re-trapping cooking & traffic smoke close to homes.',
        isDarkSurface: true,
      };
    case 'night':
    default:
      return {
        phase: 'night',
        label: 'Winter Night',
        greeting: 'Good Night',
        emoji: '🌙',
        badgeText: 'Night Inversion Shield',
        airGuidance:
          'Cold ground inversion locks smog until sunrise — keep bedroom windows latched and HEPA running.',
        isDarkSurface: true,
      };
  }
}

export function formatTemp(
  tempC: number,
  unit: 'C' | 'F' = 'C',
): number {
  if (unit === 'F') {
    return Math.round((tempC * 9) / 5 + 32);
  }
  return Math.round(tempC);
}

export function degToCardinal(deg = 25): string {
  const dirs = [
    'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
  ];
  const idx = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return dirs[idx] ?? 'NNE';
}

export function beaufortForce(windKmh: number): number {
  if (windKmh < 1) return 0;
  if (windKmh <= 5) return 1;
  if (windKmh <= 11) return 2;
  if (windKmh <= 19) return 3;
  if (windKmh <= 28) return 4;
  if (windKmh <= 38) return 5;
  if (windKmh <= 49) return 6;
  return 7;
}

/**
 * Computes live cloud density, winter fog intensity, rain, and wind speed
 * for the animated background canvas from weather & air-quality telemetry.
 */
export function computeSkyAtmosphere(params: {
  phase: TimeOfDayPhase;
  pm25?: number;
  humidityPct?: number;
  windSpeedKmh?: number;
  temperatureC?: number;
  cloudCoverPct?: number;
  rainMm?: number;
  weatherIcon?: 'sun' | 'cloud' | 'rain' | 'smog' | 'wind';
  inversionRisk?: 'trapped' | 'moderate' | 'dispersing';
  now?: Date;
}): SkyAtmosphereState {
  const {
    phase,
    pm25 = 55,
    humidityPct = 58,
    windSpeedKmh = 8,
    temperatureC = 18,
    cloudCoverPct,
    rainMm = 0,
    weatherIcon,
    inversionRisk = 'moderate',
    now = new Date(),
  } = params;

  const monthStr = new Intl.DateTimeFormat('en-US', {
    month: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(now);
  const monthNum = Number.parseInt(monthStr, 10);
  const isWinter = monthNum >= 11 || monthNum <= 2 || temperatureC <= 19;
  const isRaining = weatherIcon === 'rain' || rainMm >= 1.2;

  // Clean sky -> low cloud density (0.12..0.28); cloudy/rainy -> high cloud density (0.68..0.95)
  let cloudDensity = 0.24;
  if (typeof cloudCoverPct === 'number' && Number.isFinite(cloudCoverPct)) {
    cloudDensity = 0.1 + (Math.min(100, Math.max(0, cloudCoverPct)) / 100) * 0.85;
  } else if (isRaining) {
    cloudDensity = 0.9;
  } else if (weatherIcon === 'cloud') {
    cloudDensity = 0.74;
  } else if (weatherIcon === 'smog') {
    cloudDensity = 0.42;
  } else if (weatherIcon === 'sun') {
    cloudDensity = 0.14;
  } else if (pm25 < 40 && humidityPct < 65) {
    cloudDensity = 0.16;
  }

  if (humidityPct >= 78 && !isRaining) {
    cloudDensity = Math.min(0.88, cloudDensity + 0.22);
  } else if (humidityPct <= 45 && !isRaining) {
    cloudDensity = Math.max(0.12, cloudDensity - 0.08);
  }

  // Winter / inversion / high PM2.5 fog intensity
  let fogIntensity = 0;
  if (isWinter) {
    fogIntensity += phase === 'afternoon' ? 0.14 : 0.34;
  }
  if (inversionRisk === 'trapped') {
    fogIntensity += 0.26;
  } else if (inversionRisk === 'moderate') {
    fogIntensity += 0.12;
  }
  if (pm25 >= 110) fogIntensity += 0.22;
  else if (pm25 >= 65) fogIntensity += 0.12;
  if (humidityPct >= 75) fogIntensity += 0.14;
  fogIntensity = Math.max(0, Math.min(0.88, Math.round(fogIntensity * 100) / 100));

  const windFactor = Math.max(0.3, Math.min(2.4, windSpeedKmh / 9));

  return {
    phase,
    cloudDensity: Math.max(0.1, Math.min(0.95, Math.round(cloudDensity * 100) / 100)),
    fogIntensity,
    isWinter,
    isRaining,
    windFactor,
  };
}

