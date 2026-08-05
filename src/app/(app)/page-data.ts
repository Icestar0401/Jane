/**
 * Server-side page reads.
 *
 * Reads go through PeriodSnapshotReader, NOT through services — the deliberate
 * read/write asymmetry from Application Design Q4:C. Mutations go through Server
 * Actions; period-shaped reads come through here.
 *
 * Goal progress is fetched per goal because it is derived on read and never
 * cached (GR-9). At single-user volume that is cheap, and it means progress can
 * never be stale.
 */
import { goalService } from '@/features/goals/goal-service';
import { taskService } from '@/features/tasks/task-service';
import { journalService } from '@/features/journal/journal-service';
import { attachmentService } from '@/features/attachments/attachment-service';
import { renderMarkdown } from '@/features/journal/markdown';
import type { EntryView } from '@/features/journal/components/day-entries-panel';
import { reflectionService } from '@/features/reflection/reflection-service';
import type { ReflectionRecord } from '@/features/reflection/reflection-repository';
import type { GoalWithProgress } from '@/features/goals/components/goals-panel';
import type { CarriedOverTasks } from '@/features/tasks/task-component';
import { periodSnapshotReader } from '@/shared/readmodel/period-snapshot-reader';
import type { PeriodSnapshot } from '@/shared/readmodel/period-snapshot-reader';
import type { GoalScope, Horizon, Period } from '@/shared/period/period';

export async function loadSnapshot(period: Period): Promise<PeriodSnapshot> {
  return periodSnapshotReader.read(period);
}

export async function loadGoalsWithProgress(
  snapshot: PeriodSnapshot,
  scope: GoalScope,
): Promise<GoalWithProgress[]> {
  const inScope = snapshot.goals.filter((g) => g.scope === scope);
  return Promise.all(
    inScope.map(async (goal) => {
      const progress = await goalService.progressFor(goal.id);
      return {
        goal,
        // A goal that vanished between the two reads is treated as having no
        // linked tasks rather than crashing the page.
        progress: progress.ok ? progress.value : ({ kind: 'noLinkedTasks' } as const),
      };
    }),
  );
}

export async function loadCarriedOver(today: string): Promise<CarriedOverTasks> {
  return taskService.carriedOver(today);
}

/** Day-level mood indicators for the Month view. Populated from Unit 2 onward. */
export async function loadDayMoods(snapshot: PeriodSnapshot): Promise<Map<string, number>> {
  return new Map(snapshot.moods.map((m) => [m.date, m.rating]));
}

/**
 * Unit 2 — a day's entries with markdown pre-rendered on the server and their
 * attachments attached.
 *
 * Rendering server-side keeps the markdown parser out of the client bundle and
 * means the rendered HTML the browser receives was produced by a parser with HTML
 * disabled (MR-2).
 */
export async function loadDayEntries(date: string): Promise<EntryView[]> {
  const entries = await journalService.listForDate(date);
  return Promise.all(
    entries.map(async (entry) => ({
      ...entry,
      renderedHtml: renderMarkdown(entry.bodyMarkdown),
      attachments: await attachmentService.listForEntry(entry.id),
    })),
  );
}

export async function loadTagSuggestions(): Promise<{ name: string; usageCount: number }[]> {
  const tags = await journalService.listAllTags();
  return tags.map((t) => ({ name: t.name, usageCount: t.usageCount }));
}

/** Unit 3 — the saved reflection for a period, if one exists. */
export async function loadReflection(
  horizon: Horizon,
  anchorDate: string,
): Promise<ReflectionRecord | null> {
  return reflectionService.getForPeriod(horizon, anchorDate);
}
