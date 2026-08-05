/**
 * Shared scaffolding for the four views.
 *
 * Every view resolves its period through PeriodComponent (PR-3) and takes its
 * anchor date from the `date` query parameter, defaulting to today (PR-6). Doing
 * this in one place means the four pages cannot drift in how they interpret a
 * date.
 */
import { HorizonTabs } from '@/components/horizon-tabs';
import { PeriodNavigator } from '@/components/period-navigator';
import type { Horizon, Period } from '@/shared/period/period';
import { next, previous, resolve, todayIso } from '@/shared/period/period-component';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface ViewContext {
  readonly period: Period;
  readonly anchorDate: string;
  readonly today: string;
}

/** PR-6: an absent or malformed date falls back to the actual current date. */
export function resolveViewContext(horizon: Horizon, rawDate: string | undefined): ViewContext {
  const today = todayIso();
  const anchorDate = rawDate && ISO_DATE.test(rawDate) ? rawDate : today;
  return { period: resolve(horizon, anchorDate), anchorDate, today };
}

export function ViewChrome({
  context,
  basePath,
  children,
}: {
  readonly context: ViewContext;
  readonly basePath: string;
  readonly children: React.ReactNode;
}) {
  return (
    <>
      <HorizonTabs anchorDate={context.anchorDate} />
      <PeriodNavigator
        period={context.period}
        basePath={basePath}
        previousDate={previous(context.period).start}
        nextDate={next(context.period).start}
        todayDate={context.today}
      />
      <main className="space-y-6 p-4">{children}</main>
    </>
  );
}
