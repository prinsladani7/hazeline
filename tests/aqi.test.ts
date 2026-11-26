import { describe, expect, it } from 'vitest';
import {
  analyzeVentilationWindows,
  classifyInversionRisk,
  classifyPm25,
  classifySourceFingerprint,
} from '@shared/aqi';
import type { HourlyPoint } from '@shared/types';

function makeHour(
  hour: number,
  pm25: number,
  boundaryLayerM: number,
  windSpeedKmh = 6,
): HourlyPoint {
  const hh = String(hour).padStart(2, '0');
  const cat = classifyPm25(pm25);
  return {
    time: `2026-11-26T${hh}:00`,
    pm25,
    pm10: pm25 * 1.5,
    no2: 35,
    o3: 25,
    co: 600,
    usAqi: cat.aqi,
    europeanAqi: 40,
    temperatureC: 8,
    humidityPct: 65,
    windSpeedKmh,
    boundaryLayerM,
    inversionRisk: classifyInversionRisk(boundaryLayerM, windSpeedKmh),
  };
}

describe('EPA 2024 PM2.5 classification & inversion analysis', () => {
  it('uses updated 2024 EPA 9.0 ug/m3 Good ceiling', () => {
    expect(classifyPm25(8.5).band).toBe('Good');
    expect(classifyPm25(9.0).aqi).toBe(50);
    expect(classifyPm25(9.5).band).toBe('Moderate');
    expect(classifyPm25(180).band).toBe('Very Unhealthy');
    expect(classifyPm25(280).band).toBe('Hazardous');
  });

  it('detects trapped thermal inversions when PBL is low and winds are calm', () => {
    expect(classifyInversionRisk(150, 4)).toBe('trapped');
    expect(classifyInversionRisk(290, 6)).toBe('trapped');
    expect(classifyInversionRisk(500, 10)).toBe('moderate');
    expect(classifyInversionRisk(900, 16)).toBe('dispersing');
  });

  it('identifies optimal afternoon ventilation windows when PBL lifts and PM2.5 dips', () => {
    const hours = Array.from({ length: 24 }, (_, hr) => {
      if (hr >= 12 && hr <= 15) {
        return makeHour(hr, 24, 780, 14);
      }
      return makeHour(hr, 130, 160, 4);
    });

    const { ventilationWindows, inversionSummary } =
      analyzeVentilationWindows(hours);
    expect(inversionSummary).toContain('Strong thermal inversion');
    expect(ventilationWindows.length).toBeGreaterThan(0);
    expect(ventilationWindows[0]?.rating).toBe('optimal');
    expect(ventilationWindows[0]?.startLabel).toBe('12:00 PM');
  });

  it('recommends avoiding window opening during persistent severe smog', () => {
    const hours = Array.from({ length: 24 }, (_, hr) =>
      makeHour(hr, 210, 180, 3),
    );
    const { ventilationWindows } = analyzeVentilationWindows(hours);
    expect(ventilationWindows[0]?.rating).toBe('avoid');
  });

  it('distinguishes fine winter combustion smog from coarse road dust via PM2.5/PM10 ratio', () => {
    const smog = classifySourceFingerprint(140, 185, 58, 1200);
    expect(smog.regime).toBe('combustion_smog');
    expect(smog.pm25ToPm10Ratio).toBeGreaterThan(0.6);

    const dust = classifySourceFingerprint(40, 130, 18, 300);
    expect(dust.regime).toBe('coarse_dust');
    expect(dust.pm25ToPm10Ratio).toBeLessThan(0.42);
  });
});

