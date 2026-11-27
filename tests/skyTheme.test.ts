import { describe, expect, it } from 'vitest';
import {
  getIstClockInfo,
  getSkyThemeDescriptor,
  resolvePhaseFromHour,
} from '../client/src/utils/skyTheme';

describe('Dynamic time-of-day sky theme resolution', () => {
  it('maps India hours into morning, afternoon, evening, and night phases', () => {
    expect(resolvePhaseFromHour(6)).toBe('morning');
    expect(resolvePhaseFromHour(11)).toBe('morning');
    expect(resolvePhaseFromHour(12)).toBe('afternoon');
    expect(resolvePhaseFromHour(16)).toBe('afternoon');
    expect(resolvePhaseFromHour(17)).toBe('evening');
    expect(resolvePhaseFromHour(19)).toBe('evening');
    expect(resolvePhaseFromHour(20)).toBe('night');
    expect(resolvePhaseFromHour(2)).toBe('night');
  });

  it('auto mode tracks Asia/Kolkata time and explicit preview modes override accurately', () => {
    // 2026-11-27T02:30:00Z == 08:00 IST (morning)
    const istMorning = new Date('2026-11-27T02:30:00.000Z');
    const clockMorning = getIstClockInfo(istMorning);
    expect(clockMorning.hour).toBe(8);
    expect(getSkyThemeDescriptor('auto', istMorning).phase).toBe('morning');

    // 2026-11-27T14:45:00Z == 20:15 IST (night)
    const istNight = new Date('2026-11-27T14:45:00.000Z');
    const clockNight = getIstClockInfo(istNight);
    expect(clockNight.hour).toBe(20);
    expect(getSkyThemeDescriptor('auto', istNight).phase).toBe('night');
    expect(getSkyThemeDescriptor('auto', istNight).isDarkSurface).toBe(true);

    // Explicit override
    const forcedEvening = getSkyThemeDescriptor('evening', istMorning);
    expect(forcedEvening.phase).toBe('evening');
    expect(forcedEvening.isDarkSurface).toBe(true);
  });
});

