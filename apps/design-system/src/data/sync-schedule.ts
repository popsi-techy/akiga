/**
 * Scheduled sync — how often IGA reads an application on its own.
 *
 * One schedule per application. Turning it off keeps the settings, so turning it back on
 * restores the schedule rather than starting over. Times are UTC — the zone every
 * time in IGA is shown in (`lib/datetime`) — so a run set for 2:00 AM is listed as 2:00 AM.
 *
 * Hybrid persistence, same contract as the other stores: the seed primes an empty store,
 * thereafter localStorage is the source of truth.
 */

export const SYNC_FREQUENCIES = [
  { value: 'hourly', label: 'Every Hour' },
  { value: 'every-6h', label: 'Every 6 Hours' },
  { value: 'every-12h', label: 'Every 12 Hours' },
  { value: 'daily', label: 'Every Day' },
  { value: 'weekly', label: 'Every Week' },
] as const;
export type SyncFrequency = (typeof SYNC_FREQUENCIES)[number]['value'];

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export interface SyncSchedule {
  enabled: boolean;
  frequency: SyncFrequency;
  /** 24-hour `HH:MM` — daily and weekly runs. Interval runs start from midnight. */
  time: string;
  /** 0 = Sunday — weekly runs. */
  day: number;
}

export const DEFAULT_SCHEDULE: SyncSchedule = { enabled: false, frequency: 'daily', time: '02:00', day: 1 };

/** Applications that ship with a schedule, so the scheduled state is reachable in the demo. */
const SEED: Record<string, SyncSchedule> = {
  'app-entra': { enabled: true, frequency: 'daily', time: '02:00', day: 1 },
};

const STORE_KEY = 'iga.syncSchedules.v1';
const hasWindow = () => typeof window !== 'undefined';

/** `null` is a schedule someone removed — kept, so a seeded one does not come back. */
function readStore(): Record<string, SyncSchedule | null> {
  if (!hasWindow()) return { ...SEED };
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? { ...SEED, ...(JSON.parse(raw) as Record<string, SyncSchedule | null>) } : { ...SEED };
  } catch {
    return { ...SEED };
  }
}

/** The application's schedule, or null when one has never been set. */
export function getSyncSchedule(applicationId: string): SyncSchedule | null {
  return readStore()[applicationId] ?? null;
}

/** Pass `null` to remove the schedule; the application goes back to manual syncs only. */
export function saveSyncSchedule(applicationId: string, schedule: SyncSchedule | null): void {
  if (!hasWindow()) return;
  const all = readStore();
  all[applicationId] = schedule;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(all));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** `14:30` → `2:30 PM`. */
export function formatClock(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${pad(m)} ${suffix}`;
}

/** The schedule in a sentence fragment: "Daily at 2:00 AM", "Every 6 hours". */
export function describeSchedule(s: Pick<SyncSchedule, 'frequency' | 'time' | 'day'>): string {
  switch (s.frequency) {
    case 'hourly':
      return 'Every hour';
    case 'every-6h':
      return 'Every 6 hours';
    case 'every-12h':
      return 'Every 12 hours';
    case 'daily':
      return `Daily at ${formatClock(s.time)}`;
    case 'weekly':
      return `${WEEKDAYS[s.day]}s at ${formatClock(s.time)}`;
  }
}

/** When the schedule next fires after `from`. */
export function nextRun(s: Pick<SyncSchedule, 'frequency' | 'time' | 'day'>, from: Date = new Date()): Date {
  const d = new Date(from);
  d.setUTCSeconds(0, 0);
  const interval = s.frequency === 'hourly' ? 1 : s.frequency === 'every-6h' ? 6 : s.frequency === 'every-12h' ? 12 : 0;
  if (interval > 0) {
    // On the interval's grid from midnight: every 6 hours is 00:00, 06:00, 12:00, 18:00.
    d.setUTCMinutes(0);
    d.setUTCHours(Math.floor(d.getUTCHours() / interval) * interval + interval);
    return d;
  }
  const [h, m] = s.time.split(':').map(Number);
  d.setUTCHours(h, m);
  if (s.frequency === 'daily') {
    if (d <= from) d.setUTCDate(d.getUTCDate() + 1);
    return d;
  }
  let ahead = (s.day - d.getUTCDay() + 7) % 7;
  if (ahead === 0 && d <= from) ahead = 7;
  d.setUTCDate(d.getUTCDate() + ahead);
  return d;
}

/** "8h 12m", "45m", "2d 3h" — how long until `at`. */
export function timeUntil(at: Date, from: Date = new Date()): string {
  const mins = Math.max(0, Math.round((at.getTime() - from.getTime()) / 60_000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
