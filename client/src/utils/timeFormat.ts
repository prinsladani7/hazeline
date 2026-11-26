const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Formats an Open-Meteo local timestamp like "2026-11-26T23:00" as "26 Nov, 11:00 PM IST".
 */
export function formatLocalSlotIst(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return iso;
  const day = Number(m[3]);
  const monthIdx = Number(m[2]) - 1;
  const hr24 = Number(m[4]);
  const min = m[5];
  const suffix = hr24 >= 12 ? 'PM' : 'AM';
  const hr12 = hr24 % 12 === 0 ? 12 : hr24 % 12;
  return `${day} ${MONTHS[monthIdx] ?? m[2]}, ${hr12}:${min} ${suffix} IST`;
}

/**
 * Formats an Open-Meteo local timestamp as short "26 Nov · 11:00 PM".
 */
export function formatHourAndDay(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return iso;
  const day = Number(m[3]);
  const monthIdx = Number(m[2]) - 1;
  const hr24 = Number(m[4]);
  const suffix = hr24 >= 12 ? 'PM' : 'AM';
  const hr12 = hr24 % 12 === 0 ? 12 : hr24 % 12;
  return `${day} ${MONTHS[monthIdx] ?? m[2]} · ${hr12}:00 ${suffix}`;
}

/**
 * Formats a UTC ISO string (fetchedAt / lastSyncedAt) into India Standard Time.
 */
export function formatUtcToIst(utcIso?: string | null): string {
  if (!utcIso) return '—';
  const dt = new Date(utcIso);
  if (Number.isNaN(dt.getTime())) return utcIso;
  return (
    dt.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }) + ' IST'
  );
}

