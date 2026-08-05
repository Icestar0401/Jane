/**
 * Year view — S7.
 *
 * Year goals plus a month-by-month roll-up.
 */
import Link from 'next/link';
import { GoalsPanel } from '@/features/goals/components/goals-panel';
import { ReflectionPanel } from '@/features/reflection/components/reflection-panel';
import { monthsIn } from '@/shared/period/period-component';
import { loadGoalsWithProgress, loadReflection, loadSnapshot } from '../page-data';
import { ViewChrome, resolveViewContext } from '../view-scaffold';

export const metadata = { title: 'Year — Daily Planner' };

export default async function YearPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const context = resolveViewContext('year', params.date);

  const reflection = await loadReflection('year', context.anchorDate);

  const snapshot = await loadSnapshot(context.period);
  const yearGoals = await loadGoalsWithProgress(snapshot, 'year');

  const months = monthsIn(context.period).map((month) => {
    const tasks = snapshot.tasks.filter(
      (t) => t.plannedDate >= month.start && t.plannedDate <= month.end,
    );
    const monthGoalCount = snapshot.goals.filter(
      (g) => g.scope === 'month' && g.periodStart === month.start,
    ).length;
    return {
      period: month,
      total: tasks.length,
      completed: tasks.filter((t) => t.completedAt !== null).length,
      goalCount: monthGoalCount,
    };
  });

  return (
    <ViewChrome context={context} basePath="/year">
      <section aria-label={`Months of ${context.period.label}`}>
        <ul data-testid="year-months" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {months.map((month) => (
            <li key={month.period.start}>
              <Link
                href={`/month?date=${month.period.start}`}
                data-testid={`year-month-card-${month.period.start}`}
                className="block rounded border border-line bg-surface p-3 text-sm hover:bg-surface-muted"
              >
                <span className="block font-medium">{month.period.label}</span>
                <span className="block text-xs text-ink-muted">
                  {month.total === 0 ? 'no tasks' : `${month.completed}/${month.total} done`}
                </span>
                <span className="block text-xs text-ink-muted">
                  {month.goalCount === 0
                    ? 'no goals'
                    : `${month.goalCount} ${month.goalCount === 1 ? 'goal' : 'goals'}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <GoalsPanel
        heading={`Goals for ${context.period.label}`}
        scope="year"
        periodStart={context.period.start}
        goals={yearGoals}
      />

      <ReflectionPanel
        horizon="year"
        anchorDate={context.anchorDate}
        periodLabel={context.period.label}
        reflection={reflection}
      />
    </ViewChrome>
  );
}
