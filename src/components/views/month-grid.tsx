/**
 * MonthGrid and MonthDayCell — S7, PR-4.
 *
 * Complete Monday-to-Sunday rows. Days belonging to adjacent months are shown
 * de-emphasised and link to that month rather than being blank, so the grid stays
 * rectangular without confusion about which month is being edited.
 *
 * The mood affordance renders correctly from Unit 1 but stays empty until Unit 2
 * supplies entries. That is a consequence of Q2:B and is a benefit, not a gap:
 * when Unit 2 lands, this component needs no change.
 */
import Link from 'next/link';
import type { Period } from '@/shared/period/period';
import { daysIn, isOutsideMonth } from '@/shared/period/period-component';

const MOOD_LABELS: Readonly<Record<number, string>> = {
  1: 'Rough',
  2: 'Low',
  3: 'Okay',
  4: 'Good',
  5: 'Great',
};

const WEEKDAY_HEADINGS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface MonthDayStats {
  readonly total: number;
  readonly completed: number;
}

interface Props {
  readonly monthPeriod: Period;
  readonly weeks: readonly Period[];
  readonly statsByDate: ReadonlyMap<string, MonthDayStats>;
  readonly moodByDate: ReadonlyMap<string, number>;
  readonly today: string;
}

export function MonthGrid({ monthPeriod, weeks, statsByDate, moodByDate, today }: Props) {
  return (
    <table data-testid="month-grid" className="w-full table-fixed border-collapse text-sm">
      <caption className="sr-only">{monthPeriod.label}</caption>
      <thead>
        <tr>
          {WEEKDAY_HEADINGS.map((heading) => (
            <th key={heading} scope="col" className="p-1 text-xs font-medium text-ink-muted">
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week.start}>
            {daysIn(week).map((date) => {
              const outside = isOutsideMonth(monthPeriod, date);
              const stats = statsByDate.get(date);
              const mood = moodByDate.get(date);
              return (
                <td key={date} className="align-top p-0.5">
                  <Link
                    href={outside ? `/month?date=${date}` : `/today?date=${date}`}
                    data-testid={`month-day-cell-${date}`}
                    className={[
                      'block min-h-20 rounded border p-1.5',
                      outside
                        ? 'border-line/60 bg-surface-muted text-ink-muted/60'
                        : 'border-line bg-surface hover:bg-surface-muted',
                      date === today && !outside ? 'ring-2 ring-accent' : '',
                    ].join(' ')}
                  >
                    <span className="block text-xs font-medium">
                      {date.slice(8)}
                      {date === today && !outside ? ' · today' : ''}
                    </span>

                    {stats && stats.total > 0 ? (
                      <span
                        data-testid={`month-day-cell-${date}-task-count`}
                        className="mt-1 block text-[11px] text-ink-muted"
                      >
                        {stats.completed}/{stats.total} done
                      </span>
                    ) : null}

                    {/* Empty until Unit 2. Never colour alone — the label is the signal. */}
                    {mood !== undefined ? (
                      <span
                        data-testid={`month-day-cell-${date}-mood`}
                        className="mt-1 block text-[11px]"
                      >
                        {MOOD_LABELS[mood] ?? mood}
                      </span>
                    ) : null}
                  </Link>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
