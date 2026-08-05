/**
 * JournalRepository — entries, tags, and search (Q2:A).
 */
import type { PrismaClient } from '@/generated/prisma/client';
import { prisma as defaultClient } from '@/shared/db/client';
import { toUtcDate } from '@/shared/period/period-component';

export interface EntryRecord {
  readonly id: string;
  readonly entryDate: string;
  readonly writtenAt: Date;
  readonly bodyMarkdown: string;
  readonly moodRating: number | null;
}

export interface EntryWithDetail extends EntryRecord {
  readonly tags: readonly string[];
  readonly attachmentCount: number;
}

export interface TagSummary {
  readonly name: string;
  readonly usageCount: number;
}

export interface CreateEntryData {
  readonly entryDate: string;
  readonly bodyMarkdown: string;
  readonly moodRating?: number | null | undefined;
}

export interface JournalRepository {
  findById(id: string): Promise<EntryRecord | null>;
  findWithDetail(id: string): Promise<EntryWithDetail | null>;
  listForDate(date: string): Promise<EntryWithDetail[]>;
  listBetween(start: string, end: string): Promise<EntryWithDetail[]>;

  create(data: CreateEntryData): Promise<EntryRecord>;
  updateBody(id: string, bodyMarkdown: string): Promise<EntryRecord>;
  updateDate(id: string, entryDate: string): Promise<EntryRecord>;
  setMood(id: string, moodRating: number | null): Promise<EntryRecord>;
  delete(id: string): Promise<void>;

  /** TG-3: full replacement. TG-2: reuse existing tag rows. */
  replaceTags(entryId: string, tagNames: readonly string[]): Promise<void>;
  listAllTags(): Promise<TagSummary[]>;

  /** SR-1 to SR-4. Matches body text and tag names. */
  search(query: string, tagFilter: string | null): Promise<EntryWithDetail[]>;

  listAll(): Promise<EntryWithDetail[]>;
  deleteAll(): Promise<void>;
}

type EntryRow = {
  id: string;
  entryDate: Date;
  writtenAt: Date;
  bodyMarkdown: string;
  moodRating: number | null;
};

function isoFromStored(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toRecord(row: EntryRow): EntryRecord {
  return {
    id: row.id,
    entryDate: isoFromStored(row.entryDate),
    writtenAt: row.writtenAt,
    bodyMarkdown: row.bodyMarkdown,
    moodRating: row.moodRating,
  };
}

export class PrismaJournalRepository implements JournalRepository {
  constructor(private readonly db: PrismaClient = defaultClient) {}

  async findById(id: string): Promise<EntryRecord | null> {
    const row = await this.db.entry.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async findWithDetail(id: string): Promise<EntryWithDetail | null> {
    const row = await this.db.entry.findUnique({
      where: { id },
      include: { tags: { include: { tag: true } }, attachments: true },
    });
    if (!row) return null;
    return {
      ...toRecord(row),
      tags: row.tags.map((t) => t.tag.name).sort(),
      attachmentCount: row.attachments.length,
    };
  }

  async listForDate(date: string): Promise<EntryWithDetail[]> {
    const rows = await this.db.entry.findMany({
      where: { entryDate: toUtcDate(date) },
      // ER-6: oldest first, matching how the day unfolded.
      orderBy: { writtenAt: 'asc' },
      include: { tags: { include: { tag: true } }, attachments: true },
    });
    return rows.map((r) => ({
      ...toRecord(r),
      tags: r.tags.map((t) => t.tag.name).sort(),
      attachmentCount: r.attachments.length,
    }));
  }

  async listBetween(start: string, end: string): Promise<EntryWithDetail[]> {
    const rows = await this.db.entry.findMany({
      where: { entryDate: { gte: toUtcDate(start), lte: toUtcDate(end) } },
      orderBy: [{ entryDate: 'asc' }, { writtenAt: 'asc' }],
      include: { tags: { include: { tag: true } }, attachments: true },
    });
    return rows.map((r) => ({
      ...toRecord(r),
      tags: r.tags.map((t) => t.tag.name).sort(),
      attachmentCount: r.attachments.length,
    }));
  }

  async create(data: CreateEntryData): Promise<EntryRecord> {
    const row = await this.db.entry.create({
      data: {
        entryDate: toUtcDate(data.entryDate),
        bodyMarkdown: data.bodyMarkdown,
        moodRating: data.moodRating ?? null,
      },
    });
    return toRecord(row);
  }

  async updateBody(id: string, bodyMarkdown: string): Promise<EntryRecord> {
    // ER-3: writtenAt is deliberately not touched.
    const row = await this.db.entry.update({ where: { id }, data: { bodyMarkdown } });
    return toRecord(row);
  }

  async updateDate(id: string, entryDate: string): Promise<EntryRecord> {
    const row = await this.db.entry.update({
      where: { id },
      data: { entryDate: toUtcDate(entryDate) },
    });
    return toRecord(row);
  }

  async setMood(id: string, moodRating: number | null): Promise<EntryRecord> {
    const row = await this.db.entry.update({ where: { id }, data: { moodRating } });
    return toRecord(row);
  }

  async delete(id: string): Promise<void> {
    // Cascades remove EntryTag and Attachment rows.
    await this.db.entry.delete({ where: { id } });
  }

  async replaceTags(entryId: string, tagNames: readonly string[]): Promise<void> {
    await this.db.$transaction(async (tx) => {
      await tx.entryTag.deleteMany({ where: { entryId } });
      for (const name of tagNames) {
        // TG-2: reuse, never duplicate.
        const tag =
          (await tx.tag.findUnique({ where: { name } })) ??
          (await tx.tag.create({ data: { name } }));
        await tx.entryTag.create({ data: { entryId, tagId: tag.id } });
      }
      // TG-4: tags left with no associations are deliberately kept.
    });
  }

  async listAllTags(): Promise<TagSummary[]> {
    const rows = await this.db.tag.findMany({ include: { entries: true } });
    return rows
      .map((t) => ({ name: t.name, usageCount: t.entries.length }))
      // TG-5: most-used first, then alphabetical.
      .sort((a, b) => b.usageCount - a.usageCount || a.name.localeCompare(b.name));
  }

  async search(query: string, tagFilter: string | null): Promise<EntryWithDetail[]> {
    const trimmed = query.trim();

    // SR-5: a blank query with no filter returns nothing rather than everything.
    if (trimmed === '' && tagFilter === null) return [];

    const conditions: Record<string, unknown>[] = [];

    if (trimmed !== '') {
      // SR-1 and SR-2: body text OR tag name. SQLite LIKE is case-insensitive for
      // ASCII by default, which is what "case-insensitive substring" needs here.
      conditions.push({
        OR: [
          { bodyMarkdown: { contains: trimmed } },
          { tags: { some: { tag: { name: { contains: trimmed.toLowerCase() } } } } },
        ],
      });
    }

    if (tagFilter !== null) {
      // SR-3: the tag filter is independent of the text query.
      conditions.push({ tags: { some: { tag: { name: tagFilter.toLowerCase() } } } });
    }

    const rows = await this.db.entry.findMany({
      where: conditions.length > 0 ? { AND: conditions } : {},
      // SR-4: newest first.
      orderBy: [{ entryDate: 'desc' }, { writtenAt: 'desc' }],
      include: { tags: { include: { tag: true } }, attachments: true },
      take: 200,
    });

    return rows.map((r) => ({
      ...toRecord(r),
      tags: r.tags.map((t) => t.tag.name).sort(),
      attachmentCount: r.attachments.length,
    }));
  }

  async listAll(): Promise<EntryWithDetail[]> {
    const rows = await this.db.entry.findMany({
      orderBy: [{ entryDate: 'asc' }, { writtenAt: 'asc' }],
      include: { tags: { include: { tag: true } }, attachments: true },
    });
    return rows.map((r) => ({
      ...toRecord(r),
      tags: r.tags.map((t) => t.tag.name).sort(),
      attachmentCount: r.attachments.length,
    }));
  }

  /**
   * Deliberately does NOT delete attachment rows.
   *
   * That is the attachment domain's responsibility, and it must happen first so the
   * binaries on disk are removed while their metadata still exists. Deleting the rows
   * here would strand the files (see the ordering note in register-contributors.ts).
   * The schema cascade from Entry removes any remaining rows as a backstop.
   */
  async deleteAll(): Promise<void> {
    await this.db.$transaction(async (tx) => {
      await tx.entryTag.deleteMany({});
      await tx.entry.deleteMany({});
      await tx.tag.deleteMany({});
    });
  }
}

export const journalRepository: JournalRepository = new PrismaJournalRepository();
