/**
 * Export and erasure contributors for the journal and attachments (Q3:A, FR-8.1).
 *
 * Registered as this unit is built, so Unit 3's DataPortabilityComponent needs no
 * retrofit pass across the domains.
 */
import type {
  ErasureContributor,
  ExportContributor,
} from '@/shared/portability/contributor-registry';
import { localAttachmentStore } from '@/shared/ports/local-attachment-store';
import type { AttachmentStorePort } from '@/shared/ports/attachment-store-port';
import {
  attachmentRepository,
  type AttachmentRepository,
} from '@/features/attachments/attachment-repository';
import { journalRepository, type JournalRepository } from './journal-repository';

export function createJournalExportContributor(
  repo: JournalRepository = journalRepository,
): ExportContributor {
  return {
    name: 'journal',
    async collect() {
      const entries = await repo.listAll();
      return entries.map((e) => ({
        id: e.id,
        entryDate: e.entryDate,
        writtenAt: e.writtenAt.toISOString(),
        bodyMarkdown: e.bodyMarkdown,
        moodRating: e.moodRating,
        tags: e.tags,
      }));
    },
  };
}

export function createJournalErasureContributor(
  repo: JournalRepository = journalRepository,
): ErasureContributor {
  return {
    name: 'journal',
    async erase() {
      await repo.deleteAll();
    },
  };
}

export function createAttachmentExportContributor(
  repo: AttachmentRepository = attachmentRepository,
): ExportContributor {
  return {
    name: 'attachments',
    async collect() {
      const records = await repo.listAll();
      // Metadata only. The binaries are streamed separately by the export
      // assembler in Unit 3, because embedding 25MB files in JSON is not sensible.
      return records.map((a) => ({
        id: a.id,
        entryId: a.entryId,
        filename: a.filename,
        contentType: a.contentType,
        sizeBytes: a.sizeBytes,
        storageRef: a.storageRef,
      }));
    },
  };
}

/**
 * The store is injectable rather than resolved internally. Reaching for the module
 * singleton made this contributor untestable — a test could not verify that binaries
 * are actually deleted, which is the one thing FR-8.3 most needs verified.
 */
export function createAttachmentErasureContributor(
  repo: AttachmentRepository = attachmentRepository,
  store: AttachmentStorePort = localAttachmentStore(),
): ErasureContributor {
  return {
    name: 'attachments',
    async erase() {
      // FR-8.3 requires genuine deletion including the binaries on disk, so the
      // files go before the rows.
      const records = await repo.listAll();
      for (const record of records) {
        await store.delete(record.storageRef);
      }
      await repo.deleteAll();
    },
  };
}
