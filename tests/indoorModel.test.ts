import { describe, expect, it } from 'vitest';
import {
  auditIndoorExposure,
  calculateRequiredCadr,
} from '@shared/indoorModel';
import { DEFAULT_HOUSEHOLD_PROFILE } from '@shared/impactEngine';
import { classifyInversionRisk, classifyPm25 } from '@shared/aqi';
import type { HourlyPoint } from '@shared/types';

const sampleHour: HourlyPoint = {
  time: '2026-11-26T08:00',
  pm25: 160,
  pm10: 240,
  no2: 52,
  o3: 20,
  co: 900,
  usAqi: classifyPm25(160).aqi,
  europeanAqi: 85,
  temperatureC: 5,
  humidityPct: 76,
  windSpeedKmh: 4,
  boundaryLayerM: 140,
  inversionRisk: classifyInversionRisk(140, 4),
};

describe('Indoor air quality physics model', () => {
  it('calculates required CADR for 4.5 ACH accurately', () => {
    // 32 m2 * 2.7 m = 86.4 m3 * 4.5 = 388.8 -> 389 m3/h (~229 CFM)
    const cadr = calculateRequiredCadr(32, 2.7, 4.5);
    expect(cadr.volumeM3).toBeCloseTo(86.4, 1);
    expect(cadr.requiredM3h).toBe(389);
    expect(cadr.requiredCfm).toBe(229);
  });

  it('shows steep indoor PM2.5 reduction when Corsi-Rosenthal cube and sealing are adopted', () => {
    const baseline = auditIndoorExposure(
      160,
      [sampleHour],
      DEFAULT_HOUSEHOLD_PROFILE,
      [],
    );
    const mitigated = auditIndoorExposure(
      160,
      [sampleHour],
      DEFAULT_HOUSEHOLD_PROFILE,
      [
        'diy_corsi_rosenthal',
        'weatherstrip_door_seal',
        'range_hood_lid_protocol',
      ],
    );

    expect(mitigated.effectiveIndoorPm25).toBeLessThan(
      baseline.effectiveIndoorPm25 * 0.3,
    );
    expect(mitigated.ach).toBeGreaterThan(7);
    expect(mitigated.cigarettesPerDayMitigatedIndoor).toBeLessThan(
      baseline.cigarettesPerDayBaselineIndoor,
    );
    expect(mitigated.lungDose).toBeDefined();
    expect(mitigated.lungDose!.mitigatedTotalUgDay).toBeLessThan(
      baseline.lungDose!.baselineTotalUgDay,
    );
  });

  it('quantifies high exertion multiplier and fitted N95 lung-dose protection', () => {
    const runnerUnmasked = auditIndoorExposure(
      140,
      [sampleHour],
      {
        ...DEFAULT_HOUSEHOLD_PROFILE,
        outdoorMinutesPerDay: 60,
        outdoorExertion: 'cycling_run',
        maskType: 'none',
      },
      [],
    );
    const runnerN95 = auditIndoorExposure(
      140,
      [sampleHour],
      {
        ...DEFAULT_HOUSEHOLD_PROFILE,
        outdoorMinutesPerDay: 60,
        outdoorExertion: 'cycling_run',
        maskType: 'n95_kn95',
      },
      [],
    );

    const outdoorBase = runnerUnmasked.lungDose!.segments[3]!.baselineUg;
    const outdoorMasked = runnerN95.lungDose!.segments[3]!.mitigatedUg;
    expect(outdoorMasked).toBeCloseTo(outdoorBase * 0.1, 0);
    expect(runnerN95.lungDose!.mitigatedTotalUgDay).toBeLessThan(
      runnerUnmasked.lungDose!.baselineTotalUgDay * 0.72,
    );
  });
});

