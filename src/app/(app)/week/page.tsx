/**
 * Week view — S6.
 *
 * Seven day columns with task counts and completion, plus the week's goals.
 */
import Link from 'next/link';
import { GoalsPanel } from '@/features/goals/components/goals-panel';
import { ReflectionPanel } from '@/features/reflection/components/reflection-panel';
import { daysIn, label } from '@/shared/period/period-component';
import { loadGoalsWithProgress, loadReflection, loadSnapshot } from '../page-data';
import { ViewChrome, resolveViewContext } from '../view-scaffold';

export const metadata = { title: 'Week — Daily Planner' };

export default async function WeekPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const context = resolveViewContext('week', params.date);

  const reflection = await loadReflection('week', context.anchorDate);

  const snapshot = await loadSnapshot(context.period);
  const weekGoals = await loadGoalsWithProgress(snapshot, 'week');

  const days = daysIn(context.period).map((date) => {
    const tasks = snapshot.tasks.filter((t) => t.plannedDate === date);
    return {
      date,
      total: tasks.length,
      completed: tasks.filter((t) => t.completedAt !== null).length,
      isToday: date === context.today,
    };
  });

  return (
    <ViewChrome context={context} basePath="/week">
      <section aria-label="Days this week">
        <ul data-testid="week-days" className="grid grid-cols-1 gap-2 sm:grid-cols-7">
          {days.map((day) => (
            <li key={day.date}>
              <Link
                href={`/today?date=${day.date}`}
                data-testid={`week-day-column-${day.date}`}
                className={[
                  'block rounded border bg-surface p-3 text-sm hover:bg-surface-muted',
                  // The current day is distinguished by border AND a label, never
                  // colour alone.
                  day.isToday ? 'border-accent' : 'border-line',
                ].join(' ')}
              >
                <span className="block text-xs text-ink-muted">
                  {label('day', day.date).split(',')[0]}
                  {day.isToday ? ' · today' : ''}
                </span>
                <span className="block font-medium">{day.date.slice(8)}</span>
                <span className="block text-xs text-ink-muted">
                  {day.total === 0 ? 'nothing planned' : `${day.completed}/${day.total} done`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <GoalsPanel
        heading="This week's goals"
        scope="week"
        periodStart={context.period.start}
        goals={weekGoals}
      />

      <ReflectionPanel
        horizon="week"
        anchorDate={context.anchorDate}
        periodLabel={context.period.label}
        reflection={reflection}
      />
    </ViewChrome>
  );
}
