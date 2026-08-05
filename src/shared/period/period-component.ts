/**
 * PeriodComponent — the single source of truth for period arithmetic (PR-3).
 *
 * Pure functions. No I/O, no ambient clock reads inside the functions: callers
 * pass the date in. That makes every function trivially testable and removes
 * "what day is it" from the logic.
 *
 * PR-1: weeks start Monday, ISO 8601. Not locale-following — locale would mean
 * the same date belongs to different weeks depending on machine settings, which
 * corrupts stored weekly goals and reflections. A correctness matter, not a
 * preference.
 *
 * Why `next` and `previous` derive from `resolve`: month lengths and leap years
 * are handled in exactly one place. Two implementations would eventually
 * disagree, and a reflection covering a different range than the view that
 * triggered it is a genuinely confusing bug.
 */
import type { GoalScope, Horizon, Period } from './period';

const MS_PER_DAY = 86_400_000;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

// --- Date-string helpers --------------------------------------------------
// All arithmetic goes through UTC internally so that no host timezone offset
// can shift a date across a day boundary (XR-4).

export function toUtcDate(iso: string): Date {
  const parts = iso.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    throw new Error(`Invalid ISO date: "${iso}"`);
  }
  return new Date(Date.UTC(y, m - 1, d));
}

export function toIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  return toIso(new Date(toUtcDate(iso).getTime() + days * MS_PER_DAY));
}

/** Monday = 0 ... Sunday = 6, per PR-1. */
function mondayBasedDayIndex(date: Date): number {
  return (date.getUTCDay() + 6) % 7;
}

/** Today as a date-only ISO string, in the host timezone (XR-4). */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// --- Normalisation -------------------------------------------------------

/** First day of the ISO week containing `iso` (Monday). */
export function startOfWeek(iso: string): string {
  const date = toUtcDate(iso);
  return addDays(iso, -mondayBasedDayIndex(date));
}

export function startOfMonth(iso: string): string {
  const date = toUtcDate(iso);
  return toIso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)));
}

export function endOfMonth(iso: string): string {
  const date = toUtcDate(iso);
  // Day 0 of the following month is the last day of this one, which handles
  // both month lengths and leap years without a table.
  return toIso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)));
}

export function startOfYear(iso: string): string {
  return toIso(new Date(Date.UTC(toUtcDate(iso).getUTCFullYear(), 0, 1)));
}

export function endOfYear(iso: string): string {
  return toIso(new Date(Date.UTC(toUtcDate(iso).getUTCFullYear(), 11, 31)));
}

/**
 * GR-2: normalises a date to the canonical first day of its period for a goal
 * scope. Makes period matching an equality test and guarantees a goal belongs
 * to exactly one period.
 */
export function normalisePeriodStart(scope: GoalScope, iso: string): string {
  switch (scope) {
    case 'week':
      return startOfWeek(iso);
    case 'month':
      return startOfMonth(iso);
    case 'year':
      return startOfYear(iso);
    default: {
      const exhaustive: never = scope;
      return exhaustive;
    }
  }
}

// --- Labels --------------------------------------------------------------

function formatLongDate(iso: string): string {
  const d = toUtcDate(iso);
  return `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function label(horizon: Horizon, start: string): string {
  const d = toUtcDate(start);
  switch (horizon) {
    case 'day':
      return `${WEEKDAY_NAMES[d.getUTCDay()]}, ${formatLongDate(start)}`;
    case 'week':
      return `Week of ${formatLongDate(start)}`;
    case 'month':
      return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    case 'year':
      return String(d.getUTCFullYear());
    default: {
      const exhaustive: never = horizon;
      return exhaustive;
    }
  }
}

// --- The component -------------------------------------------------------

/** Algorithm 1: resolve a horizon plus any date into a concrete period. */
export function resolve(horizon: Horizon, iso: string): Period {
  switch (horizon) {
    case 'day':
      return { horizon, start: iso, end: iso, label: label('day', iso) };
    case 'week': {
      const start = startOfWeek(iso);
      return { horizon, start, end: addDays(start, 6), label: label('week', start) };
    }
    case 'month': {
      const start = startOfMonth(iso);
      return { horizon, start, end: endOfMonth(iso), label: label('month', start) };
    }
    case 'year': {
      const start = startOfYear(iso);
      return { horizon, start, end: endOfYear(iso), label: label('year', start) };
    }
    default: {
      const exhaustive: never = horizon;
      return exhaustive;
    }
  }
}

/** Derived from resolve so boundary logic exists once. */
export function next(period: Period): Period {
  return resolve(period.horizon, addDays(period.end, 1));
}

export function previous(period: Period): Period {
  return resolve(period.horizon, addDays(period.start, -1));
}

export function contains(period: Period, iso: string): boolean {
  return iso >= period.start && iso <= period.end;
}

/** Every date in the period, inclusive. */
export function daysIn(period: Period): string[] {
  const out: string[] = [];
  let cursor = period.start;
  while (cursor <= period.end) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

/**
 * PR-4: full Monday-to-Sunday weeks touched by a month, including days that
 * fall outside it. This is what lets the Month view render complete rectangular
 * rows with adjacent-month days de-emphasised.
 */
export function weeksIn(monthPeriod: Period): Period[] {
  if (monthPeriod.horizon !== 'month') {
    throw new Error(`weeksIn expects a month period, received "${monthPeriod.horizon}".`);
  }
  const out: Period[] = [];
  let cursor = startOfWeek(monthPeriod.start);
  while (cursor <= monthPeriod.end) {
    out.push(resolve('week', cursor));
    cursor = addDays(cursor, 7);
  }
  return out;
}

export function monthsIn(yearPeriod: Period): Period[] {
  if (yearPeriod.horizon !== 'year') {
    throw new Error(`monthsIn expects a year period, received "${yearPeriod.horizon}".`);
  }
  const year = toUtcDate(yearPeriod.start).getUTCFullYear();
  return Array.from({ length: 12 }, (_, m) =>
    resolve('month', toIso(new Date(Date.UTC(year, m, 1)))),
  );
}

/** True when the date falls outside the month being displayed (PR-4). */
export function isOutsideMonth(monthPeriod: Period, iso: string): boolean {
  return iso < monthPeriod.start || iso > monthPeriod.end;
}
