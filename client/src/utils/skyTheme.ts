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

export interface CelestialState {
  moonCycle: number; // 0 (New) -> 0.25 (First Qtr Half) -> 0.5 (Full) -> 0.75 (Last Qtr Half) -> 1
  moonAgeDays: number;
  moonIlluminationPct: number;
  moonPhaseName: string;
  moonEmoji: string;
  isWaxing: boolean;
  sunAzimuthDeg: number;
  sunCardinal: string;
  sunElevationDeg: number;
  sunArcProgress: number; // 0..1 East->West while up
  sunAboveHorizon: boolean;
  moonAzimuthDeg: number;
  moonCardinal: string;
  moonElevationDeg: number;
  moonArcProgress: number; // 0..1 East->West night transit arc
  moonAboveHorizon: boolean;
  moonriseLabel: string;
  moonsetLabel: string;
}

const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
const SYNODIC_MONTH_MS = 29.53058867 * 86_400_000;

function formatDecimalHour(hr: number): string {
  const norm = ((hr % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Computes daily lunar phase progression (Half -> Full -> Half -> New)
 * and real-time Sun & Moon compass azimuth directions and elevations for India.
 */
export function computeCelestialState(params: {
  date: Date;
  hour24?: number;
  sunriseHour?: number;
  sunsetHour?: number;
}): CelestialState {
  const { date, sunriseHour = 6.95, sunsetHour = 17.95 } = params;

  let hour24 = params.hour24;
  if (hour24 === undefined) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    })
      .format(date)
      .split(':');
    const hh = Number.parseInt(parts[0] ?? '12', 10) % 24;
    const mm = Number.parseInt(parts[1] ?? '0', 10);
    hour24 = hh + mm / 60;
  }

  const cycle =
    ((((date.getTime() - KNOWN_NEW_MOON_MS) / SYNODIC_MONTH_MS) % 1) + 1) % 1;
  const moonAgeDays = Math.round(cycle * 29.53058867 * 10) / 10;
  const illuminationFrac = (1 - Math.cos(cycle * Math.PI * 2)) / 2;
  const moonIlluminationPct = Math.round(illuminationFrac * 100);
  const isWaxing = cycle < 0.5;

  let moonPhaseName = 'Waning Gibbous';
  let moonEmoji = '🌖';
  if (cycle < 0.03 || cycle >= 0.97) {
    moonPhaseName = 'New Moon';
    moonEmoji = '🌑';
  } else if (cycle < 0.22) {
    moonPhaseName = 'Waxing Crescent';
    moonEmoji = '🌒';
  } else if (cycle < 0.28) {
    moonPhaseName = 'First Quarter Half';
    moonEmoji = '🌓';
  } else if (cycle < 0.47) {
    moonPhaseName = 'Waxing Gibbous';
    moonEmoji = '🌔';
  } else if (cycle < 0.53) {
    moonPhaseName = 'Full Moon';
    moonEmoji = '🌕';
  } else if (cycle < 0.72) {
    moonPhaseName = 'Waning Gibbous';
    moonEmoji = '🌖';
  } else if (cycle < 0.78) {
    moonPhaseName = 'Last Quarter Half';
    moonEmoji = '🌗';
  } else {
    moonPhaseName = 'Waning Crescent';
    moonEmoji = '🌘';
  }

  // Sun Azimuth & Elevation in India (East ~108° -> South 180° -> West ~252°)
  const sunAboveHorizon = hour24 >= sunriseHour && hour24 <= sunsetHour;
  const dayLen = Math.max(8, sunsetHour - sunriseHour);
  const solarNoon = sunriseHour + dayLen / 2;

  let sunArcProgress = 0.5;
  let sunAzimuthDeg = 180;
  let sunElevationDeg = 0;

  if (sunAboveHorizon) {
    sunArcProgress = Math.max(
      0.02,
      Math.min(0.98, (hour24 - sunriseHour) / dayLen),
    );
    sunAzimuthDeg = Math.round(106 + sunArcProgress * 148);
    sunElevationDeg = Math.round(Math.sin(sunArcProgress * Math.PI) * 52);
  } else {
    // Night-side solar nadir azimuth sweeps WNW -> North -> ENE
    const nightElapsed =
      hour24 > sunsetHour ? hour24 - sunsetHour : hour24 + (24 - sunsetHour);
    const nightLen = 24 - dayLen;
    const nf = Math.max(0, Math.min(1, nightElapsed / nightLen));
    sunAzimuthDeg = Math.round((254 + nf * 212) % 360);
    sunElevationDeg = -Math.round(Math.sin(nf * Math.PI) * 52);
    sunArcProgress = nf;
  }

  // Lunar transit lags Sun by cycle * 24 hours each synodic month
  const moonTransitHour = (solarNoon + cycle * 24) % 24;
  const moonriseHour = (moonTransitHour - 6 + 24) % 24;
  const moonsetHour = (moonTransitHour + 6) % 24;

  // Signed hour delta from lunar meridian transit (-12 .. +12)
  let deltaMoon = ((hour24 - moonTransitHour + 36) % 24) - 12;
  const moonAboveHorizon = Math.abs(deltaMoon) <= 6.2;
  let moonArcProgress = 0.5;
  let moonAzimuthDeg = 180;
  let moonElevationDeg = 0;

  if (moonAboveHorizon) {
    moonArcProgress = Math.max(0.04, Math.min(0.96, (deltaMoon + 6) / 12));
    moonAzimuthDeg = Math.round(92 + moonArcProgress * 176);
    moonElevationDeg = Math.round(Math.sin(moonArcProgress * Math.PI) * 58);
  } else {
    const offDelta = deltaMoon > 0 ? deltaMoon - 6 : deltaMoon + 18;
    const nf = Math.max(0, Math.min(1, offDelta / 12));
    moonAzimuthDeg = Math.round((268 + nf * 184) % 360);
    moonElevationDeg = -Math.round(Math.sin(nf * Math.PI) * 50);
    // Keep visual sky night arc smooth when user previews a night hour
    moonArcProgress = 0.18 + ((hour24 + 4) % 10) * 0.07;
  }

  return {
    moonCycle: cycle,
    moonAgeDays,
    moonIlluminationPct,
    moonPhaseName,
    moonEmoji,
    isWaxing,
    sunAzimuthDeg,
    sunCardinal: degToCardinal(sunAzimuthDeg),
    sunElevationDeg,
    sunArcProgress,
    sunAboveHorizon,
    moonAzimuthDeg,
    moonCardinal: degToCardinal(moonAzimuthDeg),
    moonElevationDeg,
    moonArcProgress,
    moonAboveHorizon,
    moonriseLabel: formatDecimalHour(moonriseHour),
    moonsetLabel: formatDecimalHour(moonsetHour),
  };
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

