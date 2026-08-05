/**
 * ReflectionRepository — reflection persistence.
 */
import type { PrismaClient } from '@/generated/prisma/client';
import { prisma as defaultClient } from '@/shared/db/client';
import type { Horizon } from '@/shared/period/period';
import { toUtcDate } from '@/shared/period/period-component';
import type { ReflectionBody } from './reflection-translator';

export interface ReflectionRecord {
  readonly id: string;
  readonly horizon: Horizon;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly body: ReflectionBody;
  readonly modelId: string;
  readonly generatedAt: Date;
  /** S13: the regeneration guard tests this before overwriting anything. */
  readonly isUserEdited: boolean;
  readonly lastEditedAt: Date | null;
}

export interface SaveReflectionData {
  readonly horizon: Horizon;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly body: ReflectionBody;
  readonly modelId: string;
}

export interface ReflectionRepository {
  findForPeriod(horizon: Horizon, periodStart: string): Promise<ReflectionRecord | null>;
  findById(id: string): Promise<ReflectionRecord | null>;
  /** Upsert: at most one reflection per period per horizon. */
  save(data: SaveReflectionData): Promise<ReflectionRecord>;
  applyUserEdit(id: string, body: ReflectionBody, editedAt: Date): Promise<ReflectionRecord>;
  delete(id: string): Promise<void>;
  listAll(): Promise<ReflectionRecord[]>;
  deleteAll(): Promise<void>;
}

type Row = {
  id: string;
  horizon: string;
  periodStart: Date;
  periodEnd: Date;
  summary: string;
  patterns: string;
  suggestedAdjustments: string;
  modelId: string;
  generatedAt: Date;
  isUserEdited: boolean;
  lastEditedAt: Date | null;
};

function iso(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
    date.getUTCDate(),
  ).padStart(2, '0')}`;
}

function toRecord(row: Row): ReflectionRecord {
  return {
    id: row.id,
    horizon: row.horizon as Horizon,
    periodStart: iso(row.periodStart),
    periodEnd: iso(row.periodEnd),
    body: {
      summary: row.summary,
      patterns: row.patterns,
      suggestedAdjustments: row.suggestedAdjustments,
    },
    modelId: row.modelId,
    generatedAt: row.generatedAt,
    isUserEdited: row.isUserEdited,
    lastEditedAt: row.lastEditedAt,
  };
}

export class PrismaReflectionRepository implements ReflectionRepository {
  constructor(private readonly db: PrismaClient = defaultClient) {}

  async findForPeriod(horizon: Horizon, periodStart: string): Promise<ReflectionRecord | null> {
    const row = await this.db.reflection.findUnique({
      where: { horizon_periodStart: { horizon, periodStart: toUtcDate(periodStart) } },
    });
    return row ? toRecord(row) : null;
  }

  async findById(id: string): Promise<ReflectionRecord | null> {
    const row = await this.db.reflection.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async save(data: SaveReflectionData): Promise<ReflectionRecord> {
    const row = await this.db.reflection.upsert({
      where: {
        horizon_periodStart: { horizon: data.horizon, periodStart: toUtcDate(data.periodStart) },
      },
      create: {
        horizon: data.horizon,
        periodStart: toUtcDate(data.periodStart),
        periodEnd: toUtcDate(data.periodEnd),
        summary: data.body.summary,
        patterns: data.body.patterns,
        suggestedAdjustments: data.body.suggestedAdjustments,
        modelId: data.modelId,
      },
      update: {
        periodEnd: toUtcDate(data.periodEnd),
        summary: data.body.summary,
        patterns: data.body.patterns,
        suggestedAdjustments: data.body.suggestedAdjustments,
        modelId: data.modelId,
        generatedAt: new Date(),
        // A regeneration produces fresh model output, so the edited flag resets.
        isUserEdited: false,
        lastEditedAt: null,
      },
    });
    return toRecord(row);
  }

  async applyUserEdit(
    id: string,
    body: ReflectionBody,
    editedAt: Date,
  ): Promise<ReflectionRecord> {
    const row = await this.db.reflection.update({
      where: { id },
      data: {
        summary: body.summary,
        patterns: body.patterns,
        suggestedAdjustments: body.suggestedAdjustments,
        // S13: an edit must be recorded as such, which is why this is a separate
        // operation from save rather than a flag on it.
        isUserEdited: true,
        lastEditedAt: editedAt,
      },
    });
    return toRecord(row);
  }

  async delete(id: string): Promise<void> {
    await this.db.reflection.delete({ where: { id } });
  }

  async listAll(): Promise<ReflectionRecord[]> {
    const rows = await this.db.reflection.findMany({
      orderBy: [{ periodStart: 'asc' }, { horizon: 'asc' }],
    });
    return rows.map(toRecord);
  }

  async deleteAll(): Promise<void> {
    await this.db.reflection.deleteMany({});
  }
}

export const reflectionRepository: ReflectionRepository = new PrismaReflectionRepository();
