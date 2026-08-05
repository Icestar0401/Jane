/**
 * GoalRepository — interface plus Prisma implementation (Q2:A).
 *
 * Note there is deliberately no progress field anywhere in this interface.
 * FR-2.5 and GR-9 require progress be derived on read, and the absence of a
 * persistence path for it is what makes the rule unbreakable rather than merely
 * documented.
 */
import type { PrismaClient } from '@/generated/prisma/client';
import { prisma as defaultClient } from '@/shared/db/client';
import type { GoalScope } from '@/shared/period/period';
import { toUtcDate } from '@/shared/period/period-component';

export interface GoalRecord {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly scope: GoalScope;
  /** Normalised to the scope on save (GR-2). */
  readonly periodStart: string;
  readonly parentGoalId: string | null;
  /** null => open. Independent of derived progress (GR-10). */
  readonly completedAt: Date | null;
}

export interface CreateGoalData {
  readonly title: string;
  readonly description?: string | undefined;
  readonly scope: GoalScope;
  readonly periodStart: string;
  readonly parentGoalId?: string | undefined;
}

export interface UpdateGoalData {
  readonly title?: string | undefined;
  readonly description?: string | null | undefined;
}

export interface GoalRepository {
  findById(id: string): Promise<GoalRecord | null>;
  listByScopeAndPeriod(scope: GoalScope, periodStart: string): Promise<GoalRecord[]>;
  listByScopeBetween(scope: GoalScope, start: string, end: string): Promise<GoalRecord[]>;
  listChildren(parentGoalId: string): Promise<GoalRecord[]>;

  create(data: CreateGoalData): Promise<GoalRecord>;
  update(id: string, data: UpdateGoalData): Promise<GoalRecord>;
  setCompletedAt(id: string, completedAt: Date | null): Promise<GoalRecord>;
  setParent(id: string, parentGoalId: string | null): Promise<GoalRecord>;
  /** GR-6: unlinks tasks then deletes, atomically. Tasks are never deleted. */
  deleteAndUnlinkTasks(id: string): Promise<void>;

  listAll(): Promise<GoalRecord[]>;
  deleteAll(): Promise<void>;
}

type PrismaGoalRow = {
  id: string;
  title: string;
  description: string | null;
  scope: string;
  periodStart: Date;
  parentGoalId: string | null;
  completedAt: Date | null;
};

function isoFromStoredDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toRecord(row: PrismaGoalRow): GoalRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    scope: row.scope as GoalScope,
    periodStart: isoFromStoredDate(row.periodStart),
    parentGoalId: row.parentGoalId,
    completedAt: row.completedAt,
  };
}

export class PrismaGoalRepository implements GoalRepository {
  constructor(private readonly db: PrismaClient = defaultClient) {}

  async findById(id: string): Promise<GoalRecord | null> {
    const row = await this.db.goal.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async listByScopeAndPeriod(scope: GoalScope, periodStart: string): Promise<GoalRecord[]> {
    const rows = await this.db.goal.findMany({
      where: { scope, periodStart: toUtcDate(periodStart) },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toRecord);
  }

  async listByScopeBetween(scope: GoalScope, start: string, end: string): Promise<GoalRecord[]> {
    const rows = await this.db.goal.findMany({
      where: { scope, periodStart: { gte: toUtcDate(start), lte: toUtcDate(end) } },
      orderBy: [{ periodStart: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toRecord);
  }

  async listChildren(parentGoalId: string): Promise<GoalRecord[]> {
    const rows = await this.db.goal.findMany({
      where: { parentGoalId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toRecord);
  }

  async create(data: CreateGoalData): Promise<GoalRecord> {
    const row = await this.db.goal.create({
      data: {
        title: data.title,
        description: data.description ?? null,
        scope: data.scope,
        periodStart: toUtcDate(data.periodStart),
        parentGoalId: data.parentGoalId ?? null,
      },
    });
    return toRecord(row);
  }

  async update(id: string, data: UpdateGoalData): Promise<GoalRecord> {
    const row = await this.db.goal.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
      },
    });
    return toRecord(row);
  }

  async setCompletedAt(id: string, completedAt: Date | null): Promise<GoalRecord> {
    const row = await this.db.goal.update({ where: { id }, data: { completedAt } });
    return toRecord(row);
  }

  async setParent(id: string, parentGoalId: string | null): Promise<GoalRecord> {
    const row = await this.db.goal.update({ where: { id }, data: { parentGoalId } });
    return toRecord(row);
  }

  async deleteAndUnlinkTasks(id: string): Promise<void> {
    await this.db.$transaction(async (tx) => {
      // GR-6: tasks survive, only the link goes.
      await tx.task.updateMany({ where: { goalId: id }, data: { goalId: null } });
      await tx.goal.delete({ where: { id } });
    });
  }

  async listAll(): Promise<GoalRecord[]> {
    const rows = await this.db.goal.findMany({
      orderBy: [{ scope: 'asc' }, { periodStart: 'asc' }],
    });
    return rows.map(toRecord);
  }

  async deleteAll(): Promise<void> {
    // Children first: the schema uses Restrict on the hierarchy (GR-5), so a
    // blanket delete would violate it.
    await this.db.$transaction(async (tx) => {
      await tx.goal.updateMany({ data: { parentGoalId: null } });
      await tx.goal.deleteMany({});
    });
  }
}

export const goalRepository: GoalRepository = new PrismaGoalRepository();
