/**
 * Deterministic date formatting, in UTC.
 *
 * UTC on purpose, and never `toLocaleString`: the server renders in the host's
 * zone and the browser in the reader's, so any local format produces a different
 * string on each side and React reports a hydration mismatch. Reading the UTC
 * parts gives one answer everywhere.
 *
 * The product had four copies of this pair before it existed, and had grown to six with
 * five different formats — two of them reading local time, which is the hydration bug this
 * module was written to stop. They all delegate here now, so "when did this happen" looks
 * the same everywhere and the house separator lives in exactly one place.
 */
export const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = MONTH_ABBR;

/**
 * What separates a date from a time: a middot, not a comma.
 *
 * "Aug 9, 2026, 2:25 AM" has two commas doing different jobs, and the eye has to work out
 * which one splits the date from the clock. The middot splits them at a glance and leaves
 * the comma to the one job it is good at.
 */
export const DATE_TIME_SEP = ' · ';

/** e.g. "Apr 20, 2026". Falls back to an em dash rather than "Invalid Date". */
export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** e.g. "2:32 PM". The clock alone, for a place that already carries the date. */
export function formatTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hours = d.getUTCHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hour12}:${minutes} ${ampm}`;
}

/** e.g. "2:32:07 PM". The clock to the second, for a log where several lines share a minute. */
export function formatTimeSeconds(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hours = d.getUTCHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const seconds = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hour12}:${minutes}:${seconds} ${ampm}`;
}

/**
 * Zones whose short name `Intl` does not know. In en-US, Asia/Kolkata comes back as
 * "GMT+5:30", which no one in India writes — they write IST.
 */
const ZONE_ABBR: Record<string, string> = {
  'Asia/Kolkata': 'IST',
  'Asia/Calcutta': 'IST',
};

/**
 * e.g. "Oct 5, 2026 · 2:30 PM IST" — the house 12-hour clock, in a named zone, with the
 * zone printed.
 *
 * For documents: a report is read by people in other offices and handed to auditors, so
 * the clock has to say which clock it is. Still deterministic — the zone is passed in
 * (the tenant's, from System Settings), never the host's or the reader's, so server and
 * browser agree.
 */
export function formatDateTimeInZone(iso: string | undefined, timeZone: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    }).formatToParts(d);
  } catch {
    // An unknown zone id — fall back to UTC rather than throw inside a render.
    return `${formatDateTime(iso)} UTC`;
  }
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  // en-US prints London as "GMT+1"; en-GB knows it as BST (and CET/CEST for the rest).
  const zone =
    ZONE_ABBR[timeZone] ??
    (timeZone.startsWith('Europe/')
      ? new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'short' })
          .formatToParts(d)
          .find((p) => p.type === 'timeZoneName')?.value ?? get('timeZoneName')
      : get('timeZoneName'));
  return `${MONTHS[Number(get('month')) - 1]} ${Number(get('day'))}, ${get('year')}${DATE_TIME_SEP}${Number(get('hour'))}:${get('minute')} ${get('dayPeriod').toUpperCase()} ${zone}`;
}

/**
 * e.g. "Oct 5, 2026" — the calendar date in a named zone. A UTC date can be a day out:
 * 8 PM UTC on Dec 31 is already Jan 1 in IST, and a report must not say otherwise.
 */
export function formatDateInZone(iso: string | undefined, timeZone: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d);
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
    return `${MONTHS[Number(get('month')) - 1]} ${Number(get('day'))}, ${get('year')}`;
  } catch {
    return formatDate(iso);
  }
}

/** e.g. "Apr 20, 2026 · 2:32 PM". */
export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${formatDate(iso)}${DATE_TIME_SEP}${formatTime(iso)}`;
}
