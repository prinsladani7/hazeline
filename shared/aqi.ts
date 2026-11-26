import type {
  ActivityVerdict,
  AirQualitySnapshot,
  AqiCategory,
  HourlyPoint,
  HouseholdProfile,
  InversionRisk,
  SourceFingerprint,
  VentilationWindow,
} from './types.js';

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
  band: AqiCategory['band'];
  color: string;
  bgTint: string;
  advisory: string;
}

// US EPA 2024 Revised PM2.5 AQI Breakpoints (annual Good ceiling tightened to 9.0 ug/m3)
const PM25_BREAKPOINTS: Breakpoint[] = [
  {
    cLow: 0.0,
    cHigh: 9.0,
    iLow: 0,
    iHigh: 50,
    band: 'Good',
    color: '#1F6E4A',
    bgTint: '#E6F4EC',
    advisory:
      'Air quality is clean. Normal outdoor activity and natural cross-ventilation are safe.',
  },
  {
    cLow: 9.1,
    cHigh: 35.4,
    iLow: 51,
    iHigh: 100,
    band: 'Moderate',
    color: '#A16207',
    bgTint: '#FEF3C7',
    advisory:
      'Unusually sensitive individuals should monitor symptoms during prolonged outdoor exertion.',
  },
  {
    cLow: 35.5,
    cHigh: 55.4,
    iLow: 101,
    iHigh: 150,
    band: 'Sensitive',
    color: '#C05621',
    bgTint: '#FFEDD5',
    advisory:
      'Children, seniors, and anyone with asthma or heart disease should shorten outdoor exertion and filter indoor air.',
  },
  {
    cLow: 55.5,
    cHigh: 125.4,
    iLow: 151,
    iHigh: 200,
    band: 'Unhealthy',
    color: '#B91C1C',
    bgTint: '#FEE2E2',
    advisory:
      'All household members should move strenuous exercise indoors, wear N95/KN95 masks in traffic, and run HEPA/Corsi-Rosenthal filtration.',
  },
  {
    cLow: 125.5,
    cHigh: 225.4,
    iLow: 201,
    iHigh: 300,
    band: 'Very Unhealthy',
    color: '#7E22CE',
    bgTint: '#F3E8FF',
    advisory:
      'Health alert: seal window gaps, avoid all outdoor exertion, and create a dedicated clean-air room indoors.',
  },
  {
    cLow: 225.5,
    cHigh: 500.4,
    iLow: 301,
    iHigh: 500,
    band: 'Hazardous',
    color: '#7F1D1D',
    bgTint: '#FCE7F3',
    advisory:
      'Emergency winter smog conditions. Stay indoors with continuous filtration, use N95s for essential errands, and suspend indoor combustion.',
  },
];

/**
 * Computes US EPA 2024 AQI and health category from 24h or hourly PM2.5 concentration (ug/m3).
 */
export function classifyPm25(pm25Raw: number): AqiCategory {
  const pm25 = Math.max(0, Math.round(pm25Raw * 10) / 10);
  for (const bp of PM25_BREAKPOINTS) {
    if (pm25 <= bp.cHigh) {
      const aqi = Math.round(
        ((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (pm25 - bp.cLow) +
          bp.iLow,
      );
      return {
        band: bp.band,
        aqi: Math.max(0, Math.min(500, aqi)),
        color: bp.color,
        bgTint: bp.bgTint,
        advisory: bp.advisory,
      };
    }
  }
  const top = PM25_BREAKPOINTS[PM25_BREAKPOINTS.length - 1]!;
  return {
    band: 'Hazardous',
    aqi: 500,
    color: top.color,
    bgTint: top.bgTint,
    advisory: top.advisory,
  };
}

/**
 * Classifies atmospheric dispersion using Planetary Boundary Layer height (m) and 10m wind speed (km/h).
 */
export function classifyInversionRisk(
  boundaryLayerM: number,
  windSpeedKmh: number,
): InversionRisk {
  if (boundaryLayerM < 220 || (boundaryLayerM < 350 && windSpeedKmh < 9)) {
    return 'trapped';
  }
  if (boundaryLayerM < 620 || windSpeedKmh < 13) {
    return 'moderate';
  }
  return 'dispersing';
}

function formatHourLabel(isoTime: string): string {
  const match = isoTime.match(/T(\d{2}):(\d{2})/);
  if (!match) return isoTime;
  const hour24 = Number(match[1]);
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:00 ${period}`;
}

function extractHour24(isoTime: string): number {
  const match = isoTime.match(/T(\d{2}):/);
  return match ? Number(match[1]) : 12;
}

/**
 * Summarizes inversion severity and finds the safest ventilation window in the next 24 hours.
 */
export function analyzeVentilationWindows(hourly: HourlyPoint[]): {
  inversionSummary: string;
  ventilationWindows: VentilationWindow[];
} {
  const next24 = hourly.slice(0, 24);
  if (next24.length === 0) {
    return {
      inversionSummary: 'No hourly telemetry available to assess thermal inversion.',
      ventilationWindows: [],
    };
  }

  const trappedHours = next24.filter((h) => h.inversionRisk === 'trapped').length;
  const peakPm25 = Math.max(...next24.map((h) => h.pm25));
  const minBoundary = Math.min(...next24.map((h) => h.boundaryLayerM));
  const maxBoundary = Math.max(...next24.map((h) => h.boundaryLayerM));

  let inversionSummary: string;
  if (trappedHours >= 12 || (peakPm25 > 100 && maxBoundary < 450)) {
    inversionSummary = `Strong thermal inversion lock: mixing layer drops to ${Math.round(minBoundary)} m during ${trappedHours} of the next 24 hours, trapping emissions close to street level.`;
  } else if (trappedHours >= 5) {
    inversionSummary = `Diurnal inversion cycle: shallow night/morning lid (${Math.round(minBoundary)} m) loosens midday up to ${Math.round(maxBoundary)} m when solar warming lifts smog.`;
  } else {
    inversionSummary = `Active atmospheric mixing: boundary layer reaches ${Math.round(maxBoundary)} m with wind helping disperse urban particulates.`;
  }

  // Score candidate daytime/afternoon hours (10:00-17:00) that avoid severe trapping
  const windows: VentilationWindow[] = [];
  let bucket: HourlyPoint[] = [];

  const flushBucket = () => {
    if (bucket.length === 0) return;
    const first = bucket[0]!;
    const last = bucket[bucket.length - 1]!;
    const avgPm25 =
      bucket.reduce((sum, item) => sum + item.pm25, 0) / bucket.length;
    const avgBoundary =
      bucket.reduce((sum, item) => sum + item.boundaryLayerM, 0) / bucket.length;

    const rating: VentilationWindow['rating'] =
      avgPm25 <= 35
        ? 'optimal'
        : avgPm25 <= 65 && avgBoundary >= 400
          ? 'brief'
          : 'avoid';

    const summary =
      rating === 'optimal'
        ? `Best natural flush window: mixing height rises to ${Math.round(avgBoundary)} m and outdoor PM2.5 dips to ${avgPm25.toFixed(0)} ug/m3. Cross-ventilate for 15-20 minutes.`
        : rating === 'brief'
          ? `Brief CO2 purge only (5-10 min): boundary layer lifts to ${Math.round(avgBoundary)} m, though PM2.5 remains elevated at ${avgPm25.toFixed(0)} ug/m3. Run filtration immediately after closing.`
          : `Avoid opening windows: outdoor PM2.5 stays at ${avgPm25.toFixed(0)} ug/m3 even at peak daytime mixing (${Math.round(avgBoundary)} m). Rely on sealed recirculation + HEPA.`;

    windows.push({
      startIso: first.time,
      endIso: last.time,
      startLabel: formatHourLabel(first.time),
      endLabel: formatHourLabel(last.time),
      avgPm25: Math.round(avgPm25 * 10) / 10,
      avgBoundaryLayerM: Math.round(avgBoundary),
      rating,
      summary,
    });
    bucket = [];
  };

  for (const point of next24) {
    const hour = extractHour24(point.time);
    const isDayWindow =
      hour >= 11 &&
      hour <= 16 &&
      point.boundaryLayerM >= 350 &&
      point.pm25 <= Math.max(45, peakPm25 * 0.85);
    if (isDayWindow) {
      bucket.push(point);
    } else {
      flushBucket();
    }
  }
  flushBucket();

  if (windows.length === 0) {
    // Provide explicit best-of-bad advisory using lowest midday PM2.5
    const midday = next24
      .filter((h) => {
        const hr = extractHour24(h.time);
        return hr >= 12 && hr <= 16;
      })
      .sort((a, b) => a.pm25 - b.pm25);
    const best = midday[0] ?? next24[0]!;
    windows.push({
      startIso: best.time,
      endIso: best.time,
      startLabel: formatHourLabel(best.time),
      endLabel: formatHourLabel(best.time),
      avgPm25: Math.round(best.pm25 * 10) / 10,
      avgBoundaryLayerM: Math.round(best.boundaryLayerM),
      rating: best.pm25 <= 55 ? 'brief' : 'avoid',
      summary:
        best.pm25 <= 55
          ? `Short 5-minute purge near ${formatHourLabel(best.time)} when PM2.5 eases to ${best.pm25.toFixed(0)} ug/m3, then re-seal.`
          : `Keep windows sealed all day: persistent inversion keeps PM2.5 at ${best.pm25.toFixed(0)} ug/m3 even at ${formatHourLabel(best.time)}. Use active indoor filtration.`,
    });
  }

  return {
    inversionSummary,
    ventilationWindows: windows.slice(0, 2),
  };
}

/**
 * Differentiates winter combustion smog vs coarse road/mineral dust using PM2.5/PM10 ratio and NO2/CO tracers.
 */
export function classifySourceFingerprint(
  pm25: number,
  pm10: number,
  no2: number,
  co: number,
): SourceFingerprint {
  const safePm10 = Math.max(1, pm10);
  const ratio = Math.round((pm25 / safePm10) * 100) / 100;

  if (ratio >= 0.6 || (no2 >= 45 && ratio >= 0.5) || co >= 900) {
    return {
      pm25ToPm10Ratio: ratio,
      regime: 'combustion_smog',
      label: 'Combustion & Secondary Winter Smog',
      explanation: `PM2.5/PM10 ratio is ${ratio} with NO₂ ${no2} µg/m³ and CO ${co} µg/m³ — fine carbonaceous particles from tailpipes, space heating, or biomass burning dominate.`,
      bestCountermeasure:
        'Cloth masks leak ultrafines; prioritize MERV-13/HEPA indoor recirculation and fitted N95/KF94 respirators outside.',
    };
  }

  if (ratio <= 0.42) {
    return {
      pm25ToPm10Ratio: ratio,
      regime: 'coarse_dust',
      label: 'Coarse Road & Mineral Dust',
      explanation: `PM2.5/PM10 ratio is ${ratio} — heavier dust/resuspension particles (2.5–10 µm) dominate over fine combustion smoke.`,
      bestCountermeasure:
        'Entryway shoe mats, damp microfiber mopping, and closing street-facing windows sharply cut dust intake.',
    };
  }

  return {
    pm25ToPm10Ratio: ratio,
    regime: 'mixed_urban',
    label: 'Mixed Urban Traffic & Dust',
    explanation: `PM2.5/PM10 ratio is ${ratio} with NO₂ ${no2} µg/m³ — a blend of vehicle exhaust, heating plumes, and resuspended road dust.`,
    bestCountermeasure:
      'Combine window draft sealing, vented cooking exhaust, and afternoon-only window purging.',
  };
}

/**
 * Generates instant right-now activity decisions grounded in live telemetry and household vulnerability.
 */
export function evaluateActivityVerdicts(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  effectiveIndoorPm25: number,
): ActivityVerdict[] {
  const { pm25, boundaryLayerM, inversionRisk } = snapshot.current;
  const hasSensitive = profile.vulnerableGroups.some(
    (g) => g === 'children' || g === 'seniors' || g === 'respiratory',
  );
  const hasN95 = profile.maskType === 'n95_kn95';
  const bestWindow = snapshot.ventilationWindows[0];

  const schoolWalkStatus: ActivityVerdict['status'] =
    pm25 <= 35 || (pm25 <= 75 && hasN95 && !hasSensitive)
      ? 'safe'
      : pm25 <= 115 || (pm25 <= 165 && hasN95)
        ? 'caution'
        : 'avoid';

  const exerciseStatus: ActivityVerdict['status'] =
    pm25 <= 25
      ? 'safe'
      : pm25 <= 55 && !hasSensitive
        ? 'caution'
        : 'avoid';

  const windowStatus: ActivityVerdict['status'] =
    pm25 <= 28 && boundaryLayerM >= 450
      ? 'safe'
      : bestWindow?.rating === 'optimal' || bestWindow?.rating === 'brief'
        ? 'caution'
        : 'avoid';

  const unventedCookingStatus: ActivityVerdict['status'] =
    profile.cookingFuel === 'induction_electric'
      ? 'safe'
      : profile.hasVentedRangeHood
        ? 'caution'
        : 'avoid';

  return [
    {
      id: 'school_walk',
      activity: 'School Run / Brisk Walk',
      status: schoolWalkStatus,
      guidance:
        schoolWalkStatus === 'safe'
          ? 'Normal walking pace is fine right now.'
          : schoolWalkStatus === 'caution'
            ? hasN95
              ? 'Keep brisk pace short; fitted N95 cuts particle intake ~90%.'
              : 'Shorten walk or wear a fitted N95/KF94; avoid busy intersections.'
            : 'Use transit/carpool with cabin recirculation; wear N95 if walking is unavoidable.',
    },
    {
      id: 'outdoor_cardio',
      activity: 'Outdoor Jogging / Cycling',
      status: exerciseStatus,
      guidance:
        exerciseStatus === 'safe'
          ? 'Low ambient PM2.5 — outdoor cardio is safe.'
          : exerciseStatus === 'caution'
            ? 'Vigorous exercise multiplies breathing volume 5–8×; keep effort light.'
            : `Move workouts indoors (${effectiveIndoorPm25} µg/m³ vs ${pm25} µg/m³ outside).`,
    },
    {
      id: 'open_windows',
      activity: 'Natural Window Flushing',
      status: windowStatus,
      guidance:
        windowStatus === 'safe'
          ? 'Mixing height is healthy — safe to cross-ventilate.'
          : windowStatus === 'caution'
            ? `Wait for ${bestWindow?.startLabel ?? 'afternoon lift'} for a brief 5–10 min purge, then re-seal.`
            : `${inversionRisk === 'trapped' ? 'Thermal inversion active' : 'High ambient PM2.5'} — keep windows sealed and recirculate filtered air.`,
    },
    {
      id: 'cooking_exhaust',
      activity: 'Stovetop Cooking',
      status: unventedCookingStatus,
      guidance:
        unventedCookingStatus === 'safe'
          ? 'Electric/induction keeps indoor NO₂ near zero; still vent oil frying smoke.'
          : unventedCookingStatus === 'caution'
            ? 'Pre-start your vented hood 3 min early and keep pot lids on.'
            : 'Avoid high-smoke searing today; boil water electrically and crack kitchen exhaust.',
    },
  ];
}

