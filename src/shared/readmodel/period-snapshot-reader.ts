/**
 * PeriodSnapshotReader — Algorithm 6.
 *
 * The read side of the deliberate read/write asymmetry (Application Design
 * Q4:C). Writes go through the owning domain's service; period-shaped reads come
 * through here, straight to repositories.
 *
 * Why: the Week, Month, and Year views need substantially the same aggregate
 * that reflection generation needs in Unit 3. Two implementations would drift,
 * and a view disagreeing with a reflection about what happened in a week is a
 * genuinely confusing bug.
 *
 * READ-ONLY BY CONSTRUCTION. No write method exists on this interface, so the
 * read path cannot mutate anything.
 *
 * ---
 * IMPORTANT — code that nothing exercises yet (Units Generation Q2:B):
 *
 * This reader reads journal entries and mood ratings from Unit 1 onward, but no
 * UI creates entries until Unit 2. Those paths are live and unexercised by normal
 * use, which is exactly the situation where a bug stays invisible.
 *
 * Mitigation, and a Unit 1 exit criterion: tests seed Entry rows directly and
 * assert this reader returns them correctly grouped, with moods derived per date.
 * See tests/integration/period-snapshot-reader.test.ts.
 */
import type { PrismaClient } from '@/generated/prisma/client';
import { prisma as defaultClient } from '@/shared/db/client';
import type { GoalScope, Period } from '@/shared/period/period';
import { daysIn, startOfWeek, toUtcDate } from '@/shared/period/period-component';
import type { GoalRecord } from '@/features/goals/goal-repository';
import { PrismaGoalRepository, type GoalRepository } from '@/features/goals/goal-repository';
import type { TaskRecord } from '@/features/tasks/task-repository';
import { PrismaTaskRepository, type TaskRepository } from '@/features/tasks/task-repository';

export interface EntrySummary {
  readonly id: string;
  readonly entryDate: string;
  readonly writtenAt: Date;
  readonly bodyMarkdown: string;
  /** null => no mood. Never conflated with the middling value 3 (FR-4.4). */
  readonly moodRating: number | null;
}

export interface DayMood {
  readonly date: string;
  readonly rating: number;
}

export interface PeriodSnapshot {
  readonly period: Period;
  readonly tasks: readonly TaskRecord[];
  readonly goals: readonly GoalRecord[];
  /** Empty until Unit 2 supplies a writer. */
  readonly entries: readonly EntrySummary[];
  /** Empty until Unit 2 supplies a writer. */
  readonly moods: readonly DayMood[];
  readonly taskStats: { readonly total: number; readonly completed: number };
}

export interface PeriodSnapshotReader {
  read(period: Period): Promise<PeriodSnapshot>;
  /** Used by Unit 3 to refuse reflecting on a period the user did not live (S14). */
  isEmpty(period: Period): Promise<boolean>;
  /**
   * One day-level mood indicator for the Month view (S7).
   *
   * Derivation rule: the LATEST entry of the day that carries a mood wins.
   *
   * Functional Design left this open between latest, mean, and most extreme.
   * Latest is chosen because a mean of a subjective ordinal scale is not
   * meaningful arithmetic, and "most extreme" would make one bad hour define a
   * whole day. The latest rating is how the day ended up feeling, which is what a
   * single indicator should convey. Recorded here as the decided rule.
   */
  dayMood(date: string): Promise<number | null>;
}

export class PrismaPeriodSnapshotReader implements PeriodSnapshotReader {
  private readonly tasks: TaskRepository;
  private readonly goals: GoalRepository;

  constructor(
    private readonly db: PrismaClient = defaultClient,
    tasks?: TaskRepository,
    goals?: GoalRepository,
  ) {
    this.tasks = tasks ?? new PrismaTaskRepository(db);
    this.goals = goals ?? new PrismaGoalRepository(db);
  }

  async read(period: Period): Promise<PeriodSnapshot> {
    const [tasks, goals, entries] = await Promise.all([
      this.tasks.listBetween(period.start, period.end),
      this.goalsInScopeFor(period),
      this.entriesBetween(period.start, period.end),
    ]);

    const moods = await this.moodsFor(period, entries);

    return {
      period,
      tasks,
      goals,
      entries,
      moods,
      taskStats: {
        total: tasks.length,
        completed: tasks.filter((t) => t.completedAt !== null).length,
      },
    };
  }

  async isEmpty(period: Period): Promise<boolean> {
    const [taskCount, entryCount, goals] = await Promise.all([
      this.db.task.count({
        where: {
          plannedDate: { gte: toUtcDate(period.start), lte: toUtcDate(period.end) },
        },
      }),
      this.db.entry.count({
        where: {
          entryDate: { gte: toUtcDate(period.start), lte: toUtcDate(period.end) },
        },
      }),
      this.goalsInScopeFor(period),
    ]);
    return taskCount === 0 && entryCount === 0 && goals.length === 0;
  }

  async dayMood(date: string): Promise<number | null> {
    const row = await this.db.entry.findFirst({
      where: { entryDate: toUtcDate(date), moodRating: { not: null } },
      orderBy: { writtenAt: 'desc' },
      select: { moodRating: true },
    });
    return row?.moodRating ?? null;
  }

  /**
   * Which goals are relevant to a period, per Algorithm 6. A day shows the goals
   * for its containing week, so the Today view has weekly context (FR-3.1).
   */
  private async goalsInScopeFor(period: Period): Promise<GoalRecord[]> {
    switch (period.horizon) {
      case 'day':
        // A week goal's periodStart is the Monday of its week, which usually
        // precedes the day itself. Querying the day's own date would find
        // nothing, so resolve the containing week first.
        return this.goals.listByScopeAndPeriod('week', startOfWeek(period.start));
      case 'week':
        // period.start is already the Monday for a week period, but normalising
        // is harmless and keeps this robust if that ever changes.
        return this.goals.listByScopeAndPeriod('week', startOfWeek(period.start));
      case 'month': {
        const [months, weeks] = await Promise.all([
          this.goals.listByScopeAndPeriod('month', period.start),
          this.goals.listByScopeBetween('week', period.start, period.end),
        ]);
        return [...months, ...weeks];
      }
      case 'year': {
        const [years, months] = await Promise.all([
          this.goals.listByScopeAndPeriod('year', period.start),
          this.goals.listByScopeBetween('month', period.start, period.end),
        ]);
        return [...years, ...months];
      }
      default: {
        const exhaustive: never = period.horizon;
        return exhaustive;
      }
    }
  }

  private async entriesBetween(start: string, end: string): Promise<EntrySummary[]> {
    const rows = await this.db.entry.findMany({
      where: { entryDate: { gte: toUtcDate(start), lte: toUtcDate(end) } },
      orderBy: { writtenAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      entryDate: isoFromStoredDate(r.entryDate),
      writtenAt: r.writtenAt,
      bodyMarkdown: r.bodyMarkdown,
      moodRating: r.moodRating,
    }));
  }

  /**
   * One mood per date that has one. Derived from the entries already loaded
   * rather than re-querying per day, which for a year view would otherwise be
   * 365 queries.
   */
  private async moodsFor(period: Period, entries: readonly EntrySummary[]): Promise<DayMood[]> {
    if (entries.length === 0) return [];

    const latestByDate = new Map<string, EntrySummary>();
    for (const entry of entries) {
      if (entry.moodRating === null) continue;
      const held = latestByDate.get(entry.entryDate);
      if (!held || entry.writtenAt.getTime() >= held.writtenAt.getTime()) {
        latestByDate.set(entry.entryDate, entry);
      }
    }

    const days = new Set(daysIn(period));
    return [...latestByDate.entries()]
      .filter(([date]) => days.has(date))
      .map(([date, entry]) => ({ date, rating: entry.moodRating as number }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
}

function isoFromStoredDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const periodSnapshotReader: PeriodSnapshotReader = new PrismaPeriodSnapshotReader();

/** Unused re-export kept explicit so the GoalScope type stays visible here. */
export type { GoalScope };
