/**
 * DataPortabilityComponent and service — S16, FR-8.1 to FR-8.3.
 *
 * This is the CONSUMER of the contributor registry defined back in Unit 1. Note that
 * it names no domain: it iterates whatever registered itself. Adding an entity means
 * registering a contributor, and a test asserts every persisted model has one.
 *
 * That indirection is the whole reason this component needs a design rather than
 * being a function. Without it, FR-8.2 would decay silently the first time someone
 * added a table and forgot the export — and a quietly incomplete export of years of
 * personal writing is exactly the failure the user was guarding against.
 */
import {
  contributorRegistry,
  type ContributorRegistry,
} from '@/shared/portability/contributor-registry';
import { localAttachmentStore } from '@/shared/ports/local-attachment-store';
import type { AttachmentStorePort } from '@/shared/ports/attachment-store-port';
import {
  attachmentRepository,
  type AttachmentRepository,
} from '@/features/attachments/attachment-repository';
import {
  createReflectionErasureContributor,
  createReflectionExportContributor,
} from '@/features/reflection/reflection-contributors';
import type { AppError } from '@/shared/result/app-error';
import { ok, type Result } from '@/shared/result/result';

export interface ExportBundle {
  readonly format: 'daily-planner-export';
  readonly version: 1;
  readonly exportedAt: string;
  /** One key per registered contributor. */
  readonly data: Record<string, unknown>;
  /** Attachment binaries, base64 encoded, keyed by attachment id. */
  readonly attachmentBinaries: Record<string, string>;
  readonly notes: readonly string[];
}

export interface EraseConfirmation {
  /** Deliberately not a boolean: a default argument cannot destroy everything. */
  readonly acknowledgement: 'I understand this permanently deletes everything';
}

export interface EraseSummary {
  readonly erased: readonly string[];
  readonly binariesDeleted: number;
}

export class DataPortabilityService {
  constructor(
    private readonly registry: ContributorRegistry = contributorRegistry,
    private readonly attachments: AttachmentRepository = attachmentRepository,
    private readonly store: AttachmentStorePort = localAttachmentStore(),
  ) {}

  /** FR-8.1, FR-8.2 — everything, in a documented machine-readable format. */
  async exportAll(): Promise<Result<ExportBundle, AppError>> {
    const data: Record<string, unknown> = {};

    for (const contributor of this.registry.allExport()) {
      data[contributor.name] = await contributor.collect();
    }

    // Binaries are collected separately rather than embedded in the metadata
    // section, because a 25MB file inside a JSON field is not usable.
    const attachmentBinaries: Record<string, string> = {};
    const records = await this.attachments.listAll();
    const missing: string[] = [];

    for (const record of records) {
      const bytes = await this.store.get(record.storageRef);
      if (bytes) {
        attachmentBinaries[record.id] = bytes.toString('base64');
      } else {
        // A row pointing at nothing — reported rather than silently dropped, so the
        // export is honest about being incomplete.
        missing.push(record.filename);
      }
    }

    return ok({
      format: 'daily-planner-export',
      version: 1,
      exportedAt: new Date().toISOString(),
      data,
      attachmentBinaries,
      notes: [
        'Sections correspond to registered export contributors.',
        'Attachment binaries are base64 encoded and keyed by attachment id.',
        'Password hashes and session tokens are deliberately excluded.',
        ...(missing.length > 0
          ? [`Warning: ${missing.length} attachment binaries were missing: ${missing.join(', ')}.`]
          : []),
      ],
    });
  }

  /**
   * FR-8.3 — genuine deletion, not a soft-delete flag.
   *
   * Requires an explicit confirmation object, so an accidental call with a default
   * argument cannot destroy everything.
   */
  async eraseAll(confirmation: EraseConfirmation): Promise<Result<EraseSummary, AppError>> {
    if (
      confirmation?.acknowledgement !== 'I understand this permanently deletes everything'
    ) {
      return {
        ok: false,
        error: {
          kind: 'ValidationFailed',
          issues: [{ path: 'confirmation', message: 'Erasure was not confirmed.' }],
        },
      };
    }

    const binaryCount = (await this.attachments.listAll()).length;
    const erased: string[] = [];

    for (const contributor of this.registry.allErasure()) {
      await contributor.erase();
      erased.push(contributor.name);
    }

    return ok({ erased, binariesDeleted: binaryCount });
  }

  /** Names registered on either side. Used by the completeness test. */
  registeredNames(): readonly string[] {
    return this.registry.registeredNames();
  }
}

/**
 * Unit 3 registers the reflection contributors. Called alongside the others at
 * startup — see register-contributors.ts.
 */
export function registerReflectionContributors(
  registry: ContributorRegistry = contributorRegistry,
): void {
  registry.registerExport(createReflectionExportContributor());
  registry.registerErasure(createReflectionErasureContributor());
}

export const dataPortabilityService = new DataPortabilityService();
