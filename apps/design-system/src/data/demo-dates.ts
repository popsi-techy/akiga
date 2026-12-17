/**
 * Demo dates that follow today, so open work always shows a realistic mix of overdue and upcoming
 * instead of going stale. Only work still open moves; completed records keep their dates.
 */
const DAY = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z)?$/;

/** Today as a date, e.g. `2026-12-17`. */
export const demoToday = () => new Date().toISOString().slice(0, 10);

/** The moment `days` from today, at a UTC time of day. */
export const fromToday = (days: number, time = '09:00') => `${new Date(Date.now() + days * DAY).toISOString().slice(0, 10)}T${time}:00.000Z`;

/** Whole days between two dates, ignoring the time of day. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY);

/** A date, or a date and time, moved by whole days and kept in the same form. */
export function shiftDate(iso: string, days: number): string {
  const moved = new Date(Date.parse(iso) + days * DAY).toISOString();
  return iso.length === 10 ? moved.slice(0, 10) : moved;
}

/** Every date inside a value, moved by whole days. `only` limits it to the moves it accepts. */
export function shiftDates<T>(value: T, days: number, only: (moved: string) => boolean = () => true): T {
  if (typeof value === 'string') {
    if (!ISO.test(value)) return value;
    const moved = shiftDate(value, days);
    return (only(moved) ? moved : value) as T;
  }
  if (Array.isArray(value)) return value.map((v) => shiftDates(v, days, only)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shiftDates(v, days, only)])) as T;
  return value;
}

/** A demo record moved so that `due` falls `days` from today. */
export const dueInDays = <T,>(record: T, due: string, days: number): T => shiftDates(record, daysBetween(due, demoToday()) + days);

function datesIn(value: unknown, into = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    if (ISO.test(value)) into.add(value);
  } else if (value && typeof value === 'object') Object.values(value).forEach((v) => datesIn(v, into));
  return into;
}

/**
 * A record stored on an earlier day, brought up to the dates its seed has today. `anchor` reads a
 * date nobody can edit. Only dates that came from the seed move; what the user did keeps its time.
 */
export function catchUp<T>(stored: T, seed: T, anchor: (record: T) => string): T {
  const days = daysBetween(anchor(stored), anchor(seed));
  if (!days) return stored;
  const seeded = datesIn(seed);
  return shiftDates(stored, days, (moved) => seeded.has(moved));
}
