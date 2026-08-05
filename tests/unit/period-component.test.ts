import { describe, expect, it } from 'vitest';
import {
  addDays,
  contains,
  daysIn,
  endOfMonth,
  isOutsideMonth,
  label,
  monthsIn,
  next,
  normalisePeriodStart,
  previous,
  resolve,
  startOfWeek,
  weeksIn,
} from '@/shared/period/period-component';

describe('PeriodComponent — week boundaries (PR-1, Monday start, ISO 8601)', () => {
  it('resolves a mid-week date to Monday through Sunday', () => {
    // 2026-08-05 is a Wednesday.
    const p = resolve('week', '2026-08-05');
    expect(p.start).toBe('2026-08-03'); // Monday
    expect(p.end).toBe('2026-08-09'); // Sunday
  });

  it('treats Monday as the first day, not the last', () => {
    expect(startOfWeek('2026-08-03')).toBe('2026-08-03');
  });

  it('treats Sunday as belonging to the week that began the previous Monday', () => {
    // The common Sunday-start bug would return 2026-08-09 here.
    expect(startOfWeek('2026-08-09')).toBe('2026-08-03');
  });

  it('handles a week spanning a year boundary', () => {
    // 2027-01-01 is a Friday; its ISO week starts Monday 2026-12-28.
    const p = resolve('week', '2027-01-01');
    expect(p.start).toBe('2026-12-28');
    expect(p.end).toBe('2027-01-03');
  });
});

describe('PeriodComponent — month boundaries', () => {
  it('resolves a full month', () => {
    const p = resolve('month', '2026-08-05');
    expect(p.start).toBe('2026-08-01');
    expect(p.end).toBe('2026-08-31');
  });

  it('handles February in a non-leap year', () => {
    expect(endOfMonth('2026-02-10')).toBe('2026-02-28');
  });

  it('handles February in a leap year', () => {
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
  });

  it('handles a 30-day month', () => {
    expect(endOfMonth('2026-04-15')).toBe('2026-04-30');
  });
});

describe('PeriodComponent — year boundaries', () => {
  it('resolves a full year', () => {
    const p = resolve('year', '2026-08-05');
    expect(p.start).toBe('2026-01-01');
    expect(p.end).toBe('2026-12-31');
  });

  it('handles a leap year length', () => {
    expect(daysIn(resolve('year', '2028-06-01'))).toHaveLength(366);
  });
});

describe('PeriodComponent — day', () => {
  it('resolves a single day to itself', () => {
    const p = resolve('day', '2026-08-05');
    expect(p.start).toBe('2026-08-05');
    expect(p.end).toBe('2026-08-05');
  });
});

describe('PeriodComponent — navigation derived from resolve', () => {
  it('steps forward a week', () => {
    expect(next(resolve('week', '2026-08-05')).start).toBe('2026-08-10');
  });

  it('steps backward a week', () => {
    expect(previous(resolve('week', '2026-08-05')).start).toBe('2026-07-27');
  });

  it('steps across a month boundary correctly', () => {
    expect(next(resolve('month', '2026-01-15')).start).toBe('2026-02-01');
  });

  it('steps backward across a year boundary', () => {
    const p = previous(resolve('month', '2026-01-15'));
    expect(p.start).toBe('2025-12-01');
    expect(p.end).toBe('2025-12-31');
  });

  it('steps forward from February in a leap year without losing a day', () => {
    const feb = resolve('month', '2028-02-01');
    expect(feb.end).toBe('2028-02-29');
    expect(next(feb).start).toBe('2028-03-01');
  });

  it('round-trips next then previous', () => {
    const start = resolve('month', '2026-08-05');
    expect(previous(next(start))).toEqual(start);
  });
});

describe('PeriodComponent — weeksIn returns complete weeks (PR-4)', () => {
  it('includes days from adjacent months so rows are rectangular', () => {
    const weeks = weeksIn(resolve('month', '2026-08-01'));
    // August 2026 starts on a Saturday, so the first row begins in July.
    expect(weeks[0]?.start).toBe('2026-07-27');
    expect(weeks.every((w) => daysIn(w).length === 7)).toBe(true);
  });

  it('covers every day of the month', () => {
    const month = resolve('month', '2026-08-01');
    const covered = new Set(weeksIn(month).flatMap((w) => daysIn(w)));
    for (const day of daysIn(month)) {
      expect(covered.has(day)).toBe(true);
    }
  });

  it('rejects a non-month period rather than guessing', () => {
    expect(() => weeksIn(resolve('week', '2026-08-05'))).toThrow(/expects a month period/);
  });
});

describe('PeriodComponent — monthsIn', () => {
  it('returns twelve months for a year', () => {
    const months = monthsIn(resolve('year', '2026-03-03'));
    expect(months).toHaveLength(12);
    expect(months[0]?.start).toBe('2026-01-01');
    expect(months[11]?.end).toBe('2026-12-31');
  });

  it('rejects a non-year period', () => {
    expect(() => monthsIn(resolve('month', '2026-08-01'))).toThrow(/expects a year period/);
  });
});

describe('PeriodComponent — labels', () => {
  it('labels each horizon distinctly', () => {
    expect(label('day', '2026-08-05')).toBe('Wednesday, 5 August 2026');
    expect(label('week', '2026-08-03')).toBe('Week of 3 August 2026');
    expect(label('month', '2026-08-01')).toBe('August 2026');
    expect(label('year', '2026-01-01')).toBe('2026');
  });
});

describe('PeriodComponent — normalisePeriodStart (GR-2)', () => {
  it('normalises to the Monday for week scope', () => {
    expect(normalisePeriodStart('week', '2026-08-05')).toBe('2026-08-03');
  });

  it('normalises to the first of the month', () => {
    expect(normalisePeriodStart('month', '2026-08-05')).toBe('2026-08-01');
  });

  it('normalises to 1 January for year scope', () => {
    expect(normalisePeriodStart('year', '2026-08-05')).toBe('2026-01-01');
  });

  it('is idempotent', () => {
    const once = normalisePeriodStart('week', '2026-08-05');
    expect(normalisePeriodStart('week', once)).toBe(once);
  });
});

describe('PeriodComponent — containment and helpers', () => {
  it('includes both endpoints', () => {
    const p = resolve('week', '2026-08-05');
    expect(contains(p, p.start)).toBe(true);
    expect(contains(p, p.end)).toBe(true);
    expect(contains(p, addDays(p.end, 1))).toBe(false);
    expect(contains(p, addDays(p.start, -1))).toBe(false);
  });

  it('identifies days outside the displayed month (PR-4)', () => {
    const august = resolve('month', '2026-08-01');
    expect(isOutsideMonth(august, '2026-07-31')).toBe(true);
    expect(isOutsideMonth(august, '2026-08-01')).toBe(false);
    expect(isOutsideMonth(august, '2026-09-01')).toBe(true);
  });

  it('addDays crosses month and year boundaries', () => {
    expect(addDays('2026-08-31', 1)).toBe('2026-09-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});
