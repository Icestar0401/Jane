/**
 * JournalService — the journal domain's public face.
 *
 * Note the one cross-domain write coupling in the application: deleting an entry
 * must first remove its attachment binaries (ER-7, AT-9). Direction matters —
 * journal depends on attachments, never the reverse.
 */
import type { AppError } from '@/shared/result/app-error';
import type { Result } from '@/shared/result/result';
import { AttachmentComponent } from '@/features/attachments/attachment-component';
import { attachmentRepository } from '@/features/attachments/attachment-repository';
import { localAttachmentStore } from '@/shared/ports/local-attachment-store';
import { JournalComponent, type SearchResult } from './journal-component';
import {
  journalRepository,
  type EntryRecord,
  type EntryWithDetail,
  type JournalRepository,
  type TagSummary,
} from './journal-repository';

export class JournalService {
  private readonly journal: JournalComponent;
  private readonly attachments: AttachmentComponent;

  constructor(repo: JournalRepository = journalRepository) {
    this.journal = new JournalComponent(repo);
    this.attachments = new AttachmentComponent(attachmentRepository, localAttachmentStore());
  }

  create(input: {
    entryDate: string;
    bodyMarkdown: string;
    moodRating?: number | null | undefined;
    tags?: readonly string[] | undefined;
  }): Promise<Result<EntryWithDetail, AppError>> {
    return this.journal.create(input);
  }

  updateBody(id: string, bodyMarkdown: string): Promise<Result<EntryRecord, AppError>> {
    return this.journal.updateBody(id, bodyMarkdown);
  }

  updateDate(id: string, entryDate: string): Promise<Result<EntryRecord, AppError>> {
    return this.journal.updateDate(id, entryDate);
  }

  setMood(id: string, moodRating: number | null): Promise<Result<EntryRecord, AppError>> {
    return this.journal.setMood(id, moodRating);
  }

  setTags(id: string, tags: readonly string[]): Promise<Result<EntryWithDetail, AppError>> {
    return this.journal.setTags(id, tags);
  }

  /**
   * Two steps, ordered deliberately: attachment binaries are removed before the
   * entry row, so a failure cannot leave the entry gone with its files stranded.
   */
  async delete(id: string): Promise<Result<void, AppError>> {
    await this.attachments.deleteAllForEntry(id);
    return this.journal.delete(id);
  }

  listForDate(date: string): Promise<EntryWithDetail[]> {
    return this.journal.listForDate(date);
  }

  findWithDetail(id: string): Promise<EntryWithDetail | null> {
    return this.journal.findWithDetail(id);
  }

  listAllTags(): Promise<TagSummary[]> {
    return this.journal.listAllTags();
  }

  search(query: string, tagFilter: string | null = null): Promise<SearchResult[]> {
    return this.journal.search(query, tagFilter);
  }
}

export const journalService = new JournalService();
