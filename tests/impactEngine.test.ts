import { describe, expect, it } from 'vitest';
import {
  buildRecommendationsAndLedger,
  DEFAULT_HOUSEHOLD_PROFILE,
} from '@shared/impactEngine';
import { classifyInversionRisk, classifyPm25 } from '@shared/aqi';
import type { AirQualitySnapshot } from '@shared/types';

const severeSnapshot: AirQualitySnapshot = {
  location: {
    name: 'Lahore',
    country: 'Pakistan',
    latitude: 31.5497,
    longitude: 74.3436,
  },
  source: 'fallback',
  fetchedAt: '2026-11-26T08:00:00Z',
  dailyPeakPm25: 220,
  dailyLowPm25: 110,
  inversionSummary: 'Strong thermal inversion',
  ventilationWindows: [],
  current: {
    time: '2026-11-26T08:00',
    pm25: 195,
    pm10: 290,
    no2: 65,
    o3: 18,
    co: 1100,
    usAqi: classifyPm25(195).aqi,
    europeanAqi: 90,
    temperatureC: 7,
    humidityPct: 80,
    windSpeedKmh: 3.5,
    boundaryLayerM: 120,
    inversionRisk: classifyInversionRisk(120, 3.5),
    category: classifyPm25(195),
  },
  hourly: [],
};

describe('Household recommendations & cumulative impact ledger', () => {
  it('ranks solid-fuel and leaf-burning mitigation at the top when applicable', () => {
    const profile = {
      ...DEFAULT_HOUSEHOLD_PROFILE,
      cookingFuel: 'biomass_wood' as const,
      heatingSource: 'wood_coal' as const,
      burnsGardenWaste: true,
      budgetTier: 'moderate_upgrade' as const,
    };

    const { recommendations, ledger } = buildRecommendationsAndLedger(
      profile,
      severeSnapshot,
      ['clean_cookstove_shift', 'heat_pump_electric_zoning', 'compost_no_leaf_burning'],
    );

    const topIds = recommendations.slice(0, 5).map((r) => r.id);
    expect(topIds).toContain('clean_cookstove_shift');
    expect(topIds).toContain('heat_pump_electric_zoning');
    expect(topIds).toContain('compost_no_leaf_burning');
    expect(ledger.neighborhoodPm25AvoidedGWeek).toBeGreaterThan(250);
    expect(ledger.co2eAvoidedKgMonth).toBeGreaterThan(150);
    expect(ledger.personalPm25AvoidedUg).toBeGreaterThan(40);
  });
});
