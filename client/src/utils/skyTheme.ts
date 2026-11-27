export type TimeOfDayPhase = 'morning' | 'afternoon' | 'evening' | 'night';
export type SkyMode = 'auto' | TimeOfDayPhase;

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

