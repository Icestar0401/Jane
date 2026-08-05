/**
 * JournalComponent — entries, moods, tags, and search (ER, MO, TG, SR rules).
 */
import { MAX_ENTRY_BODY_CHARS, MAX_TAGS_PER_ENTRY } from '@/shared/config/config';
import { notFound, validationFailed, type AppError } from '@/shared/result/app-error';
import { err, ok, type Result } from '@/shared/result/result';
import { markdownToPlainText } from './markdown';
import type {
  EntryRecord,
  EntryWithDetail,
  JournalRepository,
  TagSummary,
} from './journal-repository';

export interface SearchResult {
  readonly entry: EntryWithDetail;
  readonly excerpt: string;
  readonly matchedTags: readonly string[];
}

/** MO-1: the fixed labelled scale (Q8:B). Labels keep it stable across years. */
export const MOOD_LABELS: Readonly<Record<number, string>> = {
  1: 'Rough',
  2: 'Low',
  3: 'Okay',
  4: 'Good',
  5: 'Great',
};

export class JournalComponent {
  constructor(private readonly repo: JournalRepository) {}

  /** TG-1, TG-2: trim, lower-case, deduplicate. */
  private static normaliseTags(tagNames: readonly string[]): string[] {
    return [...new Set(tagNames.map((t) => t.trim().toLowerCase()).filter((t) => t.length > 0))];
  }

  private static validateBody(body: string): AppError | null {
    const trimmed = body.trim();
    if (trimmed.length === 0) {
      return validationFailed([{ path: 'bodyMarkdown', message: 'An entry cannot be empty.' }]);
    }
    if (trimmed.length > MAX_ENTRY_BODY_CHARS) {
      return validationFailed([
        {
          path: 'bodyMarkdown',
          message: `An entry cannot be longer than ${MAX_ENTRY_BODY_CHARS} characters.`,
        },
      ]);
    }
    return null;
  }

  private static validateTags(tags: readonly string[]): AppError | null {
    if (tags.length > MAX_TAGS_PER_ENTRY) {
      return validationFailed([
        { path: 'tags', message: `An entry can have at most ${MAX_TAGS_PER_ENTRY} tags.` },
      ]);
    }
    if (tags.some((t) => t.length > 30)) {
      return validationFailed([
        { path: 'tags', message: 'A tag cannot be longer than 30 characters.' },
      ]);
    }
    return null;
  }

  /** Algorithm 1. ER-4: any date is permitted (Q6:B). */
  async create(input: {
    entryDate: string;
    bodyMarkdown: string;
    moodRating?: number | null | undefined;
    tags?: readonly string[] | undefined;
  }): Promise<Result<EntryWithDetail, AppError>> {
    const bodyError = JournalComponent.validateBody(input.bodyMarkdown);
    if (bodyError) return err(bodyError);

    const tags = JournalComponent.normaliseTags(input.tags ?? []);
    const tagError = JournalComponent.validateTags(tags);
    if (tagError) return err(tagError);

    if (input.moodRating !== null && input.moodRating !== undefined) {
      const moodError = JournalComponent.validateMood(input.moodRating);
      if (moodError) return err(moodError);
    }

    const entry = await this.repo.create({
      entryDate: input.entryDate,
      bodyMarkdown: input.bodyMarkdown.trim(),
      moodRating: input.moodRating ?? null,
    });

    if (tags.length > 0) {
      await this.repo.replaceTags(entry.id, tags);
    }

    const detail = await this.repo.findWithDetail(entry.id);
    return detail ? ok(detail) : err(notFound('Entry', entry.id));
  }

  private static validateMood(mood: number): AppError | null {
    if (!Number.isInteger(mood) || mood < 1 || mood > 5) {
      return validationFailed([{ path: 'moodRating', message: 'Mood must be between 1 and 5.' }]);
    }
    return null;
  }

  /** ER-3: writtenAt is never changed by an edit. */
  async updateBody(id: string, bodyMarkdown: string): Promise<Result<EntryRecord, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Entry', id));
    const bodyError = JournalComponent.validateBody(bodyMarkdown);
    if (bodyError) return err(bodyError);
    return ok(await this.repo.updateBody(id, bodyMarkdown.trim()));
  }

  /** ER-4: backdating and forward-dating are both permitted (Q6:B). */
  async updateDate(id: string, entryDate: string): Promise<Result<EntryRecord, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Entry', id));
    return ok(await this.repo.updateDate(id, entryDate));
  }

  /**
   * MO-2, MO-3: null clears the mood. Clearing is a real state, not the same as
   * setting it to the middling value 3.
   */
  async setMood(id: string, moodRating: number | null): Promise<Result<EntryRecord, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Entry', id));
    if (moodRating !== null) {
      const moodError = JournalComponent.validateMood(moodRating);
      if (moodError) return err(moodError);
    }
    return ok(await this.repo.setMood(id, moodRating));
  }

  /** TG-3: full replacement. */
  async setTags(id: string, tagNames: readonly string[]): Promise<Result<EntryWithDetail, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Entry', id));

    const tags = JournalComponent.normaliseTags(tagNames);
    const tagError = JournalComponent.validateTags(tags);
    if (tagError) return err(tagError);

    await this.repo.replaceTags(id, tags);
    const detail = await this.repo.findWithDetail(id);
    return detail ? ok(detail) : err(notFound('Entry', id));
  }

  async delete(id: string): Promise<Result<void, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Entry', id));
    await this.repo.delete(id);
    return ok(undefined);
  }

  listForDate(date: string): Promise<EntryWithDetail[]> {
    return this.repo.listForDate(date);
  }

  findWithDetail(id: string): Promise<EntryWithDetail | null> {
    return this.repo.findWithDetail(id);
  }

  listAllTags(): Promise<TagSummary[]> {
    return this.repo.listAllTags();
  }

  /** Algorithm 5 — SR-1 to SR-6. */
  async search(query: string, tagFilter: string | null): Promise<SearchResult[]> {
    const trimmed = query.trim();
    const entries = await this.repo.search(trimmed, tagFilter);

    return entries.map((entry) => ({
      entry,
      excerpt: JournalComponent.excerptAround(trimmed, entry.bodyMarkdown),
      matchedTags:
        trimmed === ''
          ? []
          : entry.tags.filter((t) => t.includes(trimmed.toLowerCase())),
    }));
  }

  /** S8 requires results carry enough context to identify the entry. */
  private static excerptAround(query: string, body: string): string {
    const plain = markdownToPlainText(body);
    if (query === '') return plain.slice(0, 160) + (plain.length > 160 ? '…' : '');

    const index = plain.toLowerCase().indexOf(query.toLowerCase());
    if (index < 0) return plain.slice(0, 160) + (plain.length > 160 ? '…' : '');

    const from = Math.max(0, index - 60);
    const to = Math.min(plain.length, index + query.length + 100);
    return (
      (from > 0 ? '…' : '') + plain.slice(from, to) + (to < plain.length ? '…' : '')
    );
  }

  /**
   * MO-4: the day's indicator is the mood of the latest entry that carries one.
   * Entries with no mood are skipped rather than clearing the day.
   *
   * Note: PeriodSnapshotReader already implements this for the Month view. This
   * exists for callers holding a day's entries in memory, and both follow the same
   * rule deliberately.
   */
  static deriveDayMood(entries: readonly EntryRecord[]): number | null {
    const rated = entries
      .filter((e) => e.moodRating !== null)
      .sort((a, b) => b.writtenAt.getTime() - a.writtenAt.getTime());
    return rated[0]?.moodRating ?? null;
  }
}
