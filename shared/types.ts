export type AqiBand =
  | 'Good'
  | 'Moderate'
  | 'Sensitive'
  | 'Unhealthy'
  | 'Very Unhealthy'
  | 'Hazardous';

export interface AqiCategory {
  band: AqiBand;
  aqi: number;
  color: string;
  bgTint: string;
  advisory: string;
}

export type InversionRisk = 'trapped' | 'moderate' | 'dispersing';

export interface LocationTarget {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface HourlyPoint {
  time: string;
  pm25: number;
  pm10: number;
  no2: number;
  so2?: number;
  o3: number;
  co: number;
  usAqi: number;
  europeanAqi: number;
  temperatureC: number;
  apparentTempC?: number;
  humidityPct: number;
  windSpeedKmh: number;
  windDirectionDeg?: number;
  uvIndex?: number;
  visibilityKm?: number;
  pressureHpa?: number;
  cloudCoverPct?: number;
  rainMm?: number;
  boundaryLayerM: number;
  inversionRisk: InversionRisk;
}

export interface VentilationWindow {
  startIso: string;
  endIso: string;
  startLabel: string;
  endLabel: string;
  avgPm25: number;
  avgBoundaryLayerM: number;
  rating: 'optimal' | 'brief' | 'avoid';
  summary: string;
}

export interface AirQualitySnapshot {
  location: LocationTarget;
  source: 'open-meteo' | 'fallback';
  fetchedAt: string;
  sunriseIso?: string;
  sunsetIso?: string;
  currentHourIndex?: number;
  current: HourlyPoint & { category: AqiCategory };
  sourceFingerprint?: SourceFingerprint;
  dailyPeakPm25: number;
  dailyLowPm25: number;
  inversionSummary: string;
  ventilationWindows: VentilationWindow[];
  hourly: HourlyPoint[];
}

export type VulnerableGroup =
  | 'children'
  | 'seniors'
  | 'respiratory'
  | 'outdoor_workers';

export type HousingSeal = 'drafty' | 'standard' | 'tight';
export type CookingFuel = 'gas_lpg' | 'induction_electric' | 'biomass_wood';
export type HeatingSource =
  | 'gas_boiler'
  | 'heat_pump'
  | 'electric_space'
  | 'wood_coal'
  | 'none';
export type CommuteMode =
  | 'gas_car'
  | 'diesel_car'
  | 'public_transit'
  | 'two_wheeler'
  | 'walk_cycle'
  | 'remote';
export type BudgetTier = 'zero_cost' | 'low_budget' | 'moderate_upgrade';
export type FiltrationSetup =
  | 'none'
  | 'single_hepa'
  | 'corsi_rosenthal'
  | 'whole_home_merv13';

export type MaskType = 'none' | 'surgical_cloth' | 'n95_kn95';
export type OutdoorExertion = 'light_commute' | 'walking' | 'cycling_run';

export interface HouseholdProfile {
  householdSize: number;
  vulnerableGroups: VulnerableGroup[];
  housingSeal: HousingSeal;
  roomAreaM2: number;
  ceilingHeightM: number;
  cookingFuel: CookingFuel;
  hasVentedRangeHood: boolean;
  heatingSource: HeatingSource;
  commuteMode: CommuteMode;
  weeklyCommuteKm: number;
  usesDieselGenerator: boolean;
  burnsGardenWaste: boolean;
  budgetTier: BudgetTier;
  filtrationSetup: FiltrationSetup;
  outdoorMinutesPerDay?: number;
  outdoorExertion?: OutdoorExertion;
  maskType?: MaskType;
}

export interface SourceFingerprint {
  pm25ToPm10Ratio: number;
  regime: 'combustion_smog' | 'mixed_urban' | 'coarse_dust';
  label: string;
  explanation: string;
  bestCountermeasure: string;
}

export interface ActivityVerdict {
  id: string;
  activity: string;
  status: 'safe' | 'caution' | 'avoid';
  guidance: string;
}

export interface LungDoseBreakdown {
  outdoorMinutes: number;
  exertionLabel: string;
  maskLabel: string;
  baselineTotalUgDay: number;
  mitigatedTotalUgDay: number;
  doseReductionPct: number;
  segments: Array<{
    label: string;
    baselineUg: number;
    mitigatedUg: number;
  }>;
}

export type ActionPillar = 'routine' | 'indoor' | 'alternative' | 'community';

export interface ActionImpact {
  personalPm25DeltaUg: number;
  personalPm25ReductionPct: number;
  neighborhoodPm25AvoidedGWeek: number;
  co2eAvoidedKgMonth: number;
  monthlyNetSavingsUsd: number;
  upfrontCostUsd: number;
  directImpactExplanation: string;
}

export interface InterventionAction {
  id: string;
  title: string;
  pillar: ActionPillar;
  effort: 'quick_habit' | 'weekend_project' | 'equipment_swap' | 'civic_action';
  costTier: BudgetTier;
  summary: string;
  mechanism: string;
  steps: string[];
  applicabilityScore: number;
  isRecommended: boolean;
  impact: ActionImpact;
}

export interface HourlyExposurePoint {
  time: string;
  outdoorPm25: number;
  baselineIndoorPm25: number;
  mitigatedIndoorPm25: number;
}

export interface ExposureAudit {
  outdoorPm25: number;
  baselineIndoorPm25: number;
  effectiveIndoorPm25: number;
  cookingSpikePm25: number;
  ioRatio: number;
  totalCadrM3h: number;
  totalCadrCfm: number;
  requiredCadrM3h: number;
  requiredCadrCfm: number;
  ach: number;
  cigarettesPerDayOutdoor: number;
  cigarettesPerDayBaselineIndoor: number;
  cigarettesPerDayMitigatedIndoor: number;
  who24hMultiple: number;
  lungDose?: LungDoseBreakdown;
  hourlyComparison: HourlyExposurePoint[];
}

export interface ImpactLedger {
  adoptedCount: number;
  personalPm25AvoidedUg: number;
  cigarettesAvoidedPerWeek: number;
  neighborhoodPm25AvoidedGWeek: number;
  co2eAvoidedKgMonth: number;
  annualTreesEquivalent: number;
  monthlyNetSavingsUsd: number;
  upfrontInvestmentUsd: number;
}

export interface DailyScheduleSlot {
  windowLabel: string;
  priority: 'critical' | 'recommended' | 'optional';
  title: string;
  rationale: string;
}

export interface PlanSynthesis {
  mode: 'gemini' | 'deterministic';
  model: string;
  fallbackReason?: string;
  headline: string;
  situationDiagnosis: string;
  impactNarrative: string;
  dailySchedule: DailyScheduleSlot[];
  communityCallout: string;
}

export interface PlanResponse {
  audit: ExposureAudit;
  ledger: ImpactLedger;
  recommendations: InterventionAction[];
  synthesis: PlanSynthesis;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantChatResponse {
  mode: 'gemini' | 'deterministic';
  model: string;
  fallbackReason?: string;
  answer: string;
  keyTakeaways: string[];
  quantifiedImpact: string;
}

export interface DailyWeatherPoint {
  date: string;
  label: string;
  isToday: boolean;
  isFuture: boolean;
  isPredictedPm25?: boolean;
  tempMaxC: number;
  tempMinC: number;
  rainMm: number;
  windMaxKmh: number;
  avgPm25: number | null;
  peakPm25: number | null;
  usAqi: number | null;
  band: AqiBand | null;
  color: string;
  weatherIcon: 'sun' | 'cloud' | 'rain' | 'wind' | 'smog';
  summary: string;
}

export interface WeatherTimeline {
  location: LocationTarget;
  source: 'open-meteo' | 'fallback';
  fetchedAt: string;
  past7Days: DailyWeatherPoint[];
  past30Days: DailyWeatherPoint[];
  next7Days: DailyWeatherPoint[];
  hourlyByDate?: Record<string, HourlyPoint[]>;
  monthStats: {
    avgTempC: number;
    minTempC: number;
    maxTempC: number;
    totalRainMm: number;
    avgPm25: number;
    cleanDaysCount: number;
    badSmogDaysCount: number;
  };
  nextWeekOutlook: {
    headline: string;
    bestDayLabel: string;
    worstDayLabel: string;
    washoutExpected: boolean;
  };
}

export interface DatabaseStatus {
  provider: 'supabase' | 'local-file';
  supabaseConfigured: boolean;
  storedDailyRows: number;
  storedHourlyRows: number;
  storedCities: string[];
  lastSyncedAt: string | null;
  lastError?: string;
}

export interface ReverseLocationResult {
  location: LocationTarget;
  insideIndia: boolean;
  note: string;
}

