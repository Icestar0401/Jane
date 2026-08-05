/**
 * TaskRepository — interface plus Prisma implementation (Q2:A, NFR-2.2).
 *
 * Domain code depends on the interface only. No Prisma type appears in any
 * signature, which is what makes the implementation swappable and gives clean
 * test doubles without a test database (NFR-6.4).
 */
import type { PrismaClient } from '@/generated/prisma/client';
import { prisma as defaultClient } from '@/shared/db/client';
import { toUtcDate } from '@/shared/period/period-component';

/** A task as the domain sees it. Dates are date-only strings (XR-3). */
export interface TaskRecord {
  readonly id: string;
  readonly title: string;
  readonly notes: string | null;
  /** The day the task is FOR. Never rewritten by completion (TR-4). */
  readonly plannedDate: string;
  /** null => incomplete. Non-null is both the flag and the completion time. */
  readonly completedAt: Date | null;
  readonly position: number;
  readonly goalId: string | null;
}

export interface CreateTaskData {
  readonly title: string;
  readonly notes?: string | undefined;
  readonly plannedDate: string;
  readonly goalId?: string | undefined;
}

export interface UpdateTaskData {
  readonly title?: string | undefined;
  readonly notes?: string | null | undefined;
}

export interface TaskRepository {
  findById(id: string): Promise<TaskRecord | null>;
  listForDate(date: string): Promise<TaskRecord[]>;
  listBetween(startDate: string, endDate: string): Promise<TaskRecord[]>;
  /** TR-5: incomplete and dated before `date`. The carry-over query. */
  listIncompleteBefore(date: string): Promise<TaskRecord[]>;
  listForGoal(goalId: string): Promise<TaskRecord[]>;
  countForDate(date: string): Promise<number>;

  create(data: CreateTaskData, position: number): Promise<TaskRecord>;
  update(id: string, data: UpdateTaskData): Promise<TaskRecord>;
  setCompletedAt(id: string, completedAt: Date | null): Promise<TaskRecord>;
  setGoal(id: string, goalId: string | null): Promise<TaskRecord>;
  delete(id: string): Promise<void>;

  /** TR-9: rewrite positions contiguously from zero, atomically. */
  applyOrder(date: string, orderedIds: readonly string[]): Promise<void>;
  /** TR-10: move to another date, landing at position 0. Atomic. */
  moveToDate(id: string, destination: string): Promise<TaskRecord>;
  /** TR-12: close the position gap left by a removal. */
  closeGapAfterRemoval(date: string, removedPosition: number): Promise<void>;

  /** Export contributor support (FR-8.1). */
  listAll(): Promise<TaskRecord[]>;
  deleteAll(): Promise<void>;
}

// --- Prisma implementation ------------------------------------------------

type PrismaTaskRow = {
  id: string;
  title: string;
  notes: string | null;
  plannedDate: Date;
  completedAt: Date | null;
  position: number;
  goalId: string | null;
};

function toRecord(row: PrismaTaskRow): TaskRecord {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    plannedDate: isoFromStoredDate(row.plannedDate),
    completedAt: row.completedAt,
    position: row.position,
    goalId: row.goalId,
  };
}

/**
 * Stored DateTime values for date-only fields are written as UTC midnight, so
 * they are read back the same way. Reading them in local time would shift the
 * date for any host west of UTC.
 */
function isoFromStoredDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export class PrismaTaskRepository implements TaskRepository {
  constructor(private readonly db: PrismaClient = defaultClient) {}

  async findById(id: string): Promise<TaskRecord | null> {
    const row = await this.db.task.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async listForDate(date: string): Promise<TaskRecord[]> {
    const rows = await this.db.task.findMany({
      where: { plannedDate: toUtcDate(date) },
      orderBy: { position: 'asc' },
    });
    return rows.map(toRecord);
  }

  async listBetween(startDate: string, endDate: string): Promise<TaskRecord[]> {
    const rows = await this.db.task.findMany({
      where: { plannedDate: { gte: toUtcDate(startDate), lte: toUtcDate(endDate) } },
      orderBy: [{ plannedDate: 'asc' }, { position: 'asc' }],
    });
    return rows.map(toRecord);
  }

  async listIncompleteBefore(date: string): Promise<TaskRecord[]> {
    const rows = await this.db.task.findMany({
      where: { completedAt: null, plannedDate: { lt: toUtcDate(date) } },
      orderBy: [{ plannedDate: 'asc' }, { position: 'asc' }],
    });
    return rows.map(toRecord);
  }

  async listForGoal(goalId: string): Promise<TaskRecord[]> {
    const rows = await this.db.task.findMany({
      where: { goalId },
      orderBy: [{ plannedDate: 'asc' }, { position: 'asc' }],
    });
    return rows.map(toRecord);
  }

  async countForDate(date: string): Promise<number> {
    return this.db.task.count({ where: { plannedDate: toUtcDate(date) } });
  }

  async create(data: CreateTaskData, position: number): Promise<TaskRecord> {
    const row = await this.db.task.create({
      data: {
        title: data.title,
        notes: data.notes ?? null,
        plannedDate: toUtcDate(data.plannedDate),
        position,
        goalId: data.goalId ?? null,
      },
    });
    return toRecord(row);
  }

  async update(id: string, data: UpdateTaskData): Promise<TaskRecord> {
    const row = await this.db.task.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
    });
    return toRecord(row);
  }

  async setCompletedAt(id: string, completedAt: Date | null): Promise<TaskRecord> {
    // Deliberately does not touch plannedDate (TR-4).
    const row = await this.db.task.update({ where: { id }, data: { completedAt } });
    return toRecord(row);
  }

  async setGoal(id: string, goalId: string | null): Promise<TaskRecord> {
    const row = await this.db.task.update({ where: { id }, data: { goalId } });
    return toRecord(row);
  }

  async delete(id: string): Promise<void> {
    await this.db.task.delete({ where: { id } });
  }

  async applyOrder(date: string, orderedIds: readonly string[]): Promise<void> {
    const planned = toUtcDate(date);
    await this.db.$transaction(async (tx) => {
      // The unique constraint on (plannedDate, position) makes a direct rewrite
      // collide mid-way. Parking the rows at negative positions first avoids
      // that without dropping the constraint, which is worth keeping — it is
      // what makes a corrupt order impossible to persist.
      for (const [index, id] of orderedIds.entries()) {
        await tx.task.update({ where: { id }, data: { position: -(index + 1) } });
      }
      for (const [index, id] of orderedIds.entries()) {
        await tx.task.update({ where: { id }, data: { position: index } });
      }
      void planned;
    });
  }

  async moveToDate(id: string, destination: string): Promise<TaskRecord> {
    const destDate = toUtcDate(destination);
    return this.db.$transaction(async (tx) => {
      const task = await tx.task.findUniqueOrThrow({ where: { id } });
      const sourceIso = isoFromStoredDate(task.plannedDate);
      if (sourceIso === destination) return toRecord(task);

      // Park the mover clear of both days' position ranges.
      await tx.task.update({ where: { id }, data: { position: -1_000_000 } });

      // Source: close the gap.
      const sourceTail = await tx.task.findMany({
        where: { plannedDate: task.plannedDate, position: { gt: task.position } },
        orderBy: { position: 'asc' },
      });
      for (const t of sourceTail) {
        await tx.task.update({ where: { id: t.id }, data: { position: t.position - 1 } });
      }

      // Destination: make room at the front (TR-10, Q10:B). Descending order so
      // each shift lands on a free slot.
      const destExisting = await tx.task.findMany({
        where: { plannedDate: destDate },
        orderBy: { position: 'desc' },
      });
      for (const t of destExisting) {
        await tx.task.update({ where: { id: t.id }, data: { position: t.position + 1 } });
      }

      const moved = await tx.task.update({
        where: { id },
        data: { plannedDate: destDate, position: 0 },
      });
      return toRecord(moved);
    });
  }

  async closeGapAfterRemoval(date: string, removedPosition: number): Promise<void> {
    const planned = toUtcDate(date);
    await this.db.$transaction(async (tx) => {
      const tail = await tx.task.findMany({
        where: { plannedDate: planned, position: { gt: removedPosition } },
        orderBy: { position: 'asc' },
      });
      for (const t of tail) {
        await tx.task.update({ where: { id: t.id }, data: { position: t.position - 1 } });
      }
    });
  }

  async listAll(): Promise<TaskRecord[]> {
    const rows = await this.db.task.findMany({
      orderBy: [{ plannedDate: 'asc' }, { position: 'asc' }],
    });
    return rows.map(toRecord);
  }

  async deleteAll(): Promise<void> {
    await this.db.task.deleteMany({});
  }
}

export const taskRepository: TaskRepository = new PrismaTaskRepository();
