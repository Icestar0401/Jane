'use client';

/**
 * PeriodNavigator — S8 navigation criteria, PR-5, PR-6.
 *
 * The label is ALWAYS period.label, never independently formatted here. PR-3
 * requires one source of period arithmetic, and a header that formats its own
 * label is a second source that will eventually disagree with the view.
 */
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Period } from '@/shared/period/period';

interface Props {
  readonly period: Period;
  readonly basePath: string;
  readonly previousDate: string;
  readonly nextDate: string;
  readonly todayDate: string;
}

export function PeriodNavigator({
  period,
  basePath,
  previousDate,
  nextDate,
  todayDate,
}: Props) {
  const router = useRouter();
  const [jumpOpen, setJumpOpen] = useState(false);

  const go = (date: string) => router.push(`${basePath}?date=${date}`);

  return (
    <div
      data-testid="period-navigator"
      className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-3"
    >
      <button
        type="button"
        onClick={() => go(previousDate)}
        aria-label="Previous period"
        data-testid="period-nav-previous-button"
        className="rounded border border-line px-2 py-1 text-sm hover:bg-surface-muted"
      >
        ←
      </button>

      <span data-testid="period-nav-label" className="text-sm font-semibold">
        {period.label}
      </span>

      <button
        type="button"
        onClick={() => go(nextDate)}
        aria-label="Next period"
        data-testid="period-nav-next-button"
        className="rounded border border-line px-2 py-1 text-sm hover:bg-surface-muted"
      >
        →
      </button>

      <button
        type="button"
        onClick={() => go(todayDate)}
        data-testid="period-nav-today-button"
        className="rounded border border-line px-3 py-1 text-sm hover:bg-surface-muted"
      >
        Today
      </button>

      <button
        type="button"
        onClick={() => setJumpOpen((v) => !v)}
        aria-expanded={jumpOpen}
        data-testid="period-nav-jump-button"
        className="rounded border border-line px-3 py-1 text-sm hover:bg-surface-muted"
      >
        Jump to…
      </button>

      {jumpOpen ? (
        <label className="flex items-center gap-2 text-sm">
          <span className="sr-only">Jump to date</span>
          <input
            type="date"
            defaultValue={period.start}
            data-testid="period-nav-jump-input"
            onChange={(event) => {
              if (event.target.value) {
                setJumpOpen(false);
                go(event.target.value);
              }
            }}
            className="rounded border border-line px-2 py-1"
          />
        </label>
      ) : null}
    </div>
  );
}
