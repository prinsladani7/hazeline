import type {
  AirQualitySnapshot,
  HouseholdProfile,
  ImpactLedger,
  InterventionAction,
} from './types.js';
import { ACTION_BLUEPRINTS } from './actionsCatalog.js';
import {
  auditIndoorExposure,
  BERKELEY_EARTH_UG_PER_CIGARETTE,
} from './indoorModel.js';

export const DEFAULT_HOUSEHOLD_PROFILE: HouseholdProfile = {
  householdSize: 4,
  vulnerableGroups: ['children'],
  housingSeal: 'standard',
  roomAreaM2: 32,
  ceilingHeightM: 2.7,
  cookingFuel: 'gas_lpg',
  hasVentedRangeHood: false,
  heatingSource: 'gas_boiler',
  commuteMode: 'gas_car',
  weeklyCommuteKm: 90,
  usesDieselGenerator: false,
  burnsGardenWaste: false,
  budgetTier: 'low_budget',
  filtrationSetup: 'none',
  outdoorMinutesPerDay: 45,
  outdoorExertion: 'walking',
  maskType: 'none',
};

const BUDGET_RANK: Record<HouseholdProfile['budgetTier'], number> = {
  zero_cost: 0,
  low_budget: 1,
  moderate_upgrade: 2,
};

/**
 * Scores and ranks all interventions for a specific household profile & live smog snapshot,
 * computing exact marginal personal exposure delta plus cumulative impact ledger.
 */
export function buildRecommendationsAndLedger(
  profile: HouseholdProfile,
  snapshot: AirQualitySnapshot,
  adoptedActionIds: string[],
): {
  audit: ReturnType<typeof auditIndoorExposure>;
  recommendations: InterventionAction[];
  ledger: ImpactLedger;
} {
  const adoptedSet = new Set(adoptedActionIds);
  const audit = auditIndoorExposure(
    snapshot.current.pm25,
    snapshot.hourly,
    profile,
    adoptedActionIds,
  );

  // Baseline exposure without any adopted actions for measuring marginal personal PM2.5 drop per action
  const baseAudit = auditIndoorExposure(
    snapshot.current.pm25,
    snapshot.hourly,
    profile,
    [],
  );

  const userBudgetRank = BUDGET_RANK[profile.budgetTier];

  const recommendations: InterventionAction[] = ACTION_BLUEPRINTS.map((bp) => {
    const evalResult = bp.evaluate(profile, snapshot);
    const singleAudit = auditIndoorExposure(
      snapshot.current.pm25,
      snapshot.hourly,
      profile,
      [bp.id],
    );

    const marginalDropUg = Math.max(
      0,
      Math.round((baseAudit.effectiveIndoorPm25 - singleAudit.effectiveIndoorPm25) * 10) /
        10,
    );
    const marginalDropPct =
      baseAudit.effectiveIndoorPm25 > 0
        ? Math.round((marginalDropUg / baseAudit.effectiveIndoorPm25) * 100)
        : 0;

    // Slight budget penalty if action exceeds user's selected budget tier
    const actionCostRank = BUDGET_RANK[bp.costTier];
    const budgetPenalty = actionCostRank > userBudgetRank ? 18 : 0;
    const adjustedScore = Math.max(
      5,
      Math.min(100, evalResult.applicabilityScore - budgetPenalty),
    );

    return {
      id: bp.id,
      title: bp.title,
      pillar: bp.pillar,
      effort: bp.effort,
      costTier: bp.costTier,
      summary: bp.summary,
      mechanism: bp.mechanism,
      steps: bp.steps,
      applicabilityScore: adjustedScore,
      isRecommended: adjustedScore >= 58,
      impact: {
        personalPm25DeltaUg: marginalDropUg,
        personalPm25ReductionPct: marginalDropPct,
        neighborhoodPm25AvoidedGWeek: evalResult.neighborhoodPm25AvoidedGWeek,
        co2eAvoidedKgMonth: evalResult.co2eAvoidedKgMonth,
        monthlyNetSavingsUsd: bp.monthlyNetSavingsUsd,
        upfrontCostUsd: bp.upfrontCostUsd,
        directImpactExplanation: evalResult.directImpactExplanation,
      },
    };
  }).sort((a, b) => b.applicabilityScore - a.applicabilityScore);

  const adoptedActions = recommendations.filter((r) => adoptedSet.has(r.id));
  const personalPm25AvoidedUg = Math.max(
    0,
    Math.round((audit.baselineIndoorPm25 - audit.effectiveIndoorPm25) * 10) / 10,
  );
  const cigarettesAvoidedPerWeek =
    Math.round(
      ((personalPm25AvoidedUg * 7) / BERKELEY_EARTH_UG_PER_CIGARETTE) * 10,
    ) / 10;

  const neighborhoodPm25AvoidedGWeek =
    Math.round(
      adoptedActions.reduce(
        (sum, a) => sum + a.impact.neighborhoodPm25AvoidedGWeek,
        0,
      ) * 10,
    ) / 10;

  const co2eAvoidedKgMonth = Math.round(
    adoptedActions.reduce((sum, a) => sum + a.impact.co2eAvoidedKgMonth, 0),
  );

  // Mature urban tree absorbs ~21 kg CO2/year -> 1.75 kg/month
  const annualTreesEquivalent =
    Math.round(((co2eAvoidedKgMonth * 12) / 21) * 10) / 10;

  const monthlyNetSavingsUsd = adoptedActions.reduce(
    (sum, a) => sum + a.impact.monthlyNetSavingsUsd,
    0,
  );
  const upfrontInvestmentUsd = adoptedActions.reduce(
    (sum, a) => sum + a.impact.upfrontCostUsd,
    0,
  );

  return {
    audit,
    recommendations,
    ledger: {
      adoptedCount: adoptedActions.length,
      personalPm25AvoidedUg,
      cigarettesAvoidedPerWeek,
      neighborhoodPm25AvoidedGWeek,
      co2eAvoidedKgMonth,
      annualTreesEquivalent,
      monthlyNetSavingsUsd,
      upfrontInvestmentUsd,
    },
  };
}

