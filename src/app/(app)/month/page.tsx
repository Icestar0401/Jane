/**
 * Month view — S7.
 */
import { GoalsPanel } from '@/features/goals/components/goals-panel';
import { MonthGrid, type MonthDayStats } from '@/components/views/month-grid';
import { ReflectionPanel } from '@/features/reflection/components/reflection-panel';
import { weeksIn } from '@/shared/period/period-component';
import { loadDayMoods, loadGoalsWithProgress, loadReflection, loadSnapshot } from '../page-data';
import { ViewChrome, resolveViewContext } from '../view-scaffold';

export const metadata = { title: 'Month — Daily Planner' };

export default async function MonthPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const context = resolveViewContext('month', params.date);

  const reflection = await loadReflection('month', context.anchorDate);

  const snapshot = await loadSnapshot(context.period);
  const [monthGoals, moodByDate] = await Promise.all([
    loadGoalsWithProgress(snapshot, 'month'),
    loadDayMoods(snapshot),
  ]);

  const statsByDate = new Map<string, MonthDayStats>();
  for (const task of snapshot.tasks) {
    const held = statsByDate.get(task.plannedDate) ?? { total: 0, completed: 0 };
    statsByDate.set(task.plannedDate, {
      total: held.total + 1,
      completed: held.completed + (task.completedAt !== null ? 1 : 0),
    });
  }

  return (
    <ViewChrome context={context} basePath="/month">
      <section aria-label={`Calendar for ${context.period.label}`}>
        <MonthGrid
          monthPeriod={context.period}
          weeks={weeksIn(context.period)}
          statsByDate={statsByDate}
          moodByDate={moodByDate}
          today={context.today}
        />
      </section>

      <GoalsPanel
        heading={`Goals for ${context.period.label}`}
        scope="month"
        periodStart={context.period.start}
        goals={monthGoals}
      />

      <ReflectionPanel
        horizon="month"
        anchorDate={context.anchorDate}
        periodLabel={context.period.label}
        reflection={reflection}
      />
    </ViewChrome>
  );
}
