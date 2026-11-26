import type {
  CookingFuel,
  ExposureAudit,
  FiltrationSetup,
  HourlyPoint,
  HouseholdProfile,
  HousingSeal,
} from './types.js';

export const BERKELEY_EARTH_UG_PER_CIGARETTE = 22;

const BASE_IO_RATIOS: Record<HousingSeal, number> = {
  drafty: 0.65,
  standard: 0.45,
  tight: 0.25,
};

// Typical combined infiltration + natural deposition rate (h^-1)
const BASE_REMOVAL_RATE_ACH: Record<HousingSeal, number> = {
  drafty: 1.4,
  standard: 0.9,
  tight: 0.55,
};

export const FILTRATION_CADR_M3H: Record<FiltrationSetup, number> = {
  none: 0,
  single_hepa: 340, // ~200 CFM medium room purifier
  corsi_rosenthal: 765, // ~450 CFM DIY 4x MERV-13 cube
  whole_home_merv13: 1020, // ~600 CFM central/multi-unit
};

const COOKING_SPIKE_UG: Record<CookingFuel, number> = {
  induction_electric: 6,
  gas_lpg: 24,
  biomass_wood: 115,
};

export function m3hToCfm(m3h: number): number {
  return Math.round(m3h / 1.699);
}

export function calculateRequiredCadr(
  roomAreaM2: number,
  ceilingHeightM: number,
  targetAch = 4.5,
): { volumeM3: number; requiredM3h: number; requiredCfm: number } {
  const safeArea = Math.max(8, Math.min(200, roomAreaM2));
  const safeHeight = Math.max(2.0, Math.min(5.0, ceilingHeightM));
  const volumeM3 = safeArea * safeHeight;
  const requiredM3h = Math.round(volumeM3 * targetAch);
  return {
    volumeM3,
    requiredM3h,
    requiredCfm: m3hToCfm(requiredM3h),
  };
}

export function computeEffectiveFiltrationCadr(
  baselineSetup: FiltrationSetup,
  adoptedActionIds: Set<string>,
): number {
  let cadr = FILTRATION_CADR_M3H[baselineSetup];
  if (adoptedActionIds.has('diy_corsi_rosenthal')) {
    cadr = Math.max(cadr, FILTRATION_CADR_M3H.corsi_rosenthal);
    if (baselineSetup === 'single_hepa') {
      cadr = FILTRATION_CADR_M3H.single_hepa + FILTRATION_CADR_M3H.corsi_rosenthal;
    }
  }
  return cadr;
}

export function computeEffectiveIoRatio(
  seal: HousingSeal,
  adoptedActionIds: Set<string>,
): { ioRatio: number; baseRemovalAch: number } {
  let ioRatio = BASE_IO_RATIOS[seal];
  let baseRemovalAch = BASE_REMOVAL_RATE_ACH[seal];

  if (adoptedActionIds.has('weatherstrip_door_seal')) {
    if (seal === 'drafty') {
      ioRatio = 0.42;
      baseRemovalAch = 0.9;
    } else if (seal === 'standard') {
      ioRatio = 0.3;
      baseRemovalAch = 0.7;
    } else {
      ioRatio = 0.22;
    }
  }

  if (adoptedActionIds.has('timed_afternoon_purge')) {
    ioRatio = Math.max(0.18, ioRatio - 0.03);
  }

  return { ioRatio, baseRemovalAch };
}

export function computeCookingContribution(
  profile: HouseholdProfile,
  adoptedActionIds: Set<string>,
): { baselineSpike: number; mitigatedSpike: number } {
  const rawSpike = COOKING_SPIKE_UG[profile.cookingFuel];
  const baselineHoodFactor = profile.hasVentedRangeHood ? 0.42 : 1.0;
  const baselineSpike = rawSpike * baselineHoodFactor;

  let mitigatedFuel = profile.cookingFuel;
  if (adoptedActionIds.has('induction_kettle_swap') && mitigatedFuel === 'gas_lpg') {
    mitigatedFuel = 'induction_electric';
  }
  if (adoptedActionIds.has('clean_cookstove_shift') && mitigatedFuel === 'biomass_wood') {
    mitigatedFuel = 'induction_electric';
  }

  let mitigatedRaw = COOKING_SPIKE_UG[mitigatedFuel];
  const hoodActive =
    profile.hasVentedRangeHood || adoptedActionIds.has('range_hood_lid_protocol');
  const hoodFactor = adoptedActionIds.has('range_hood_lid_protocol')
    ? 0.32
    : hoodActive
      ? 0.42
      : 1.0;

  if (adoptedActionIds.has('wet_mop_dust_suppression')) {
    mitigatedRaw = Math.max(2, mitigatedRaw - 2);
  }

  return {
    baselineSpike: Math.round(baselineSpike * 10) / 10,
    mitigatedSpike: Math.round(mitigatedRaw * hoodFactor * 10) / 10,
  };
}

/**
 * Computes full indoor air quality physics audit for current conditions + 24h comparison curve.
 */
export function auditIndoorExposure(
  outdoorPm25: number,
  hourly: HourlyPoint[],
  profile: HouseholdProfile,
  adoptedActionIds: string[],
): ExposureAudit {
  const adopted = new Set(adoptedActionIds);
  const { requiredM3h, requiredCfm, volumeM3 } = calculateRequiredCadr(
    profile.roomAreaM2,
    profile.ceilingHeightM,
  );

  // Baseline (without newly adopted actions)
  const baseIo = BASE_IO_RATIOS[profile.housingSeal];
  const baseRemoval = BASE_REMOVAL_RATE_ACH[profile.housingSeal];
  const baseCadr = FILTRATION_CADR_M3H[profile.filtrationSetup];
  const baseAch = baseCadr / volumeM3;
  const baseFilterFactor = baseRemoval / (baseRemoval + baseAch);

  // Mitigated (with adopted actions)
  const { ioRatio: mitigatedIo, baseRemovalAch: mitigatedRemoval } =
    computeEffectiveIoRatio(profile.housingSeal, adopted);
  const mitigatedCadr = computeEffectiveFiltrationCadr(
    profile.filtrationSetup,
    adopted,
  );
  const mitigatedAch = mitigatedCadr / volumeM3;
  const mitigatedFilterFactor =
    mitigatedRemoval / (mitigatedRemoval + mitigatedAch);

  const { baselineSpike, mitigatedSpike } = computeCookingContribution(
    profile,
    adopted,
  );

  // Filtration also attenuates indoor cooking spike
  const effectiveCookingBaseline = baselineSpike * baseFilterFactor;
  const effectiveCookingMitigated = mitigatedSpike * mitigatedFilterFactor;

  const baselineIndoorPm25 =
    Math.round((outdoorPm25 * baseIo * baseFilterFactor + effectiveCookingBaseline) * 10) /
    10;
  const effectiveIndoorPm25 =
    Math.round(
      (outdoorPm25 * mitigatedIo * mitigatedFilterFactor + effectiveCookingMitigated) *
        10,
    ) / 10;

  const effectiveIoRatio =
    outdoorPm25 > 0
      ? Math.round((effectiveIndoorPm25 / outdoorPm25) * 100) / 100
      : mitigatedIo;

  const hourlyComparison = hourly.slice(0, 24).map((h) => {
    const baseIn =
      Math.round((h.pm25 * baseIo * baseFilterFactor + effectiveCookingBaseline) * 10) /
      10;
    const mitIn =
      Math.round(
        (h.pm25 * mitigatedIo * mitigatedFilterFactor + effectiveCookingMitigated) * 10,
      ) / 10;
    return {
      time: h.time,
      outdoorPm25: Math.round(h.pm25 * 10) / 10,
      baselineIndoorPm25: baseIn,
      mitigatedIndoorPm25: mitIn,
    };
  });

  return {
    outdoorPm25: Math.round(outdoorPm25 * 10) / 10,
    baselineIndoorPm25,
    effectiveIndoorPm25,
    cookingSpikePm25: Math.round(effectiveCookingMitigated * 10) / 10,
    ioRatio: effectiveIoRatio,
    totalCadrM3h: mitigatedCadr,
    totalCadrCfm: m3hToCfm(mitigatedCadr),
    requiredCadrM3h: requiredM3h,
    requiredCadrCfm: requiredCfm,
    ach: Math.round(mitigatedAch * 10) / 10,
    cigarettesPerDayOutdoor:
      Math.round((outdoorPm25 / BERKELEY_EARTH_UG_PER_CIGARETTE) * 10) / 10,
    cigarettesPerDayBaselineIndoor:
      Math.round((baselineIndoorPm25 / BERKELEY_EARTH_UG_PER_CIGARETTE) * 10) / 10,
    cigarettesPerDayMitigatedIndoor:
      Math.round((effectiveIndoorPm25 / BERKELEY_EARTH_UG_PER_CIGARETTE) * 10) / 10,
    who24hMultiple: Math.round((effectiveIndoorPm25 / 15) * 10) / 10,
    hourlyComparison,
  };
}

