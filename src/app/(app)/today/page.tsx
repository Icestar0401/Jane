/**
 * Today view — S5.
 *
 * Shows today's tasks, carried-over work, and the week's goals for context.
 * The journal and reflection panels are deliberate placeholders: Unit 2 fills the
 * first, Unit 3 the second. Having them here now means Unit 3 fills a component
 * rather than restructuring this layout.
 */
import { CarriedOverPanel } from '@/features/tasks/components/carried-over-panel';
import { TaskList } from '@/features/tasks/components/task-list';
import { GoalsPanel } from '@/features/goals/components/goals-panel';
import { DayEntriesPanel } from '@/features/journal/components/day-entries-panel';
import { startOfWeek } from '@/shared/period/period-component';
import {
  loadCarriedOver,
  loadDayEntries,
  loadGoalsWithProgress,
  loadSnapshot,
  loadTagSuggestions,
} from '../page-data';
import { ReflectionPanel } from '@/features/reflection/components/reflection-panel';
import { loadReflection } from '../page-data';
import { ViewChrome, resolveViewContext } from '../view-scaffold';

export const metadata = { title: 'Today — Daily Planner' };

export default async function TodayPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const context = resolveViewContext('day', params.date);

  const reflection = await loadReflection('day', context.anchorDate);

  const [snapshot, carried, dayEntries, tagSuggestions] = await Promise.all([
    loadSnapshot(context.period),
    loadCarriedOver(context.anchorDate),
    loadDayEntries(context.anchorDate),
    loadTagSuggestions(),
  ]);
  const weekGoals = await loadGoalsWithProgress(snapshot, 'week');

  return (
    <ViewChrome context={context} basePath="/today">
      {/* S2: absent entirely when nothing is outstanding (TR-7). */}
      <CarriedOverPanel
        today={context.anchorDate}
        recent={carried.recent}
        older={carried.older}
        olderCount={carried.olderCount}
      />

      <TaskList date={context.anchorDate} tasks={snapshot.tasks} />

      <GoalsPanel
        heading="This week's goals"
        scope="week"
        periodStart={startOfWeek(context.anchorDate)}
        goals={weekGoals}
      />

      {/* Unit 2 — the placeholder is now the real journal. */}
      <DayEntriesPanel
        date={context.anchorDate}
        entries={dayEntries}
        tagSuggestions={tagSuggestions}
      />
      <ReflectionPanel
        horizon="day"
        anchorDate={context.anchorDate}
        periodLabel={context.period.label}
        reflection={reflection}
      />
    </ViewChrome>
  );
}
