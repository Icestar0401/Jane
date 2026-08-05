/**
 * Registers every domain's export and erasure contributors.
 *
 * Called once at application startup. Idempotent — the registry throws on a
 * duplicate name, so a guard prevents a double registration during Next.js hot
 * reload from crashing the dev server.
 *
 * Unit 2 adds journal, tag, and attachment contributors here.
 * Unit 3 adds reflection contributors and the consuming DataPortabilityComponent.
 */
import {
  createAccountErasureContributor,
  createAccountExportContributor,
} from '@/features/account/account-contributors';
import {
  createGoalErasureContributor,
  createGoalExportContributor,
} from '@/features/goals/goal-contributors';
import {
  createTaskErasureContributor,
  createTaskExportContributor,
} from '@/features/tasks/task-contributors';
import {
  createAttachmentErasureContributor,
  createAttachmentExportContributor,
  createJournalErasureContributor,
  createJournalExportContributor,
} from '@/features/journal/journal-contributors';
import {
  createReflectionErasureContributor,
  createReflectionExportContributor,
} from '@/features/reflection/reflection-contributors';
import { contributorRegistry, type ContributorRegistry } from './contributor-registry';

/** Entities whose content must be covered by export and erasure. */
export const UNIT_1_CONTRIBUTOR_NAMES = ['tasks', 'goals', 'account'] as const;
export const UNIT_2_CONTRIBUTOR_NAMES = ['journal', 'attachments'] as const;
export const UNIT_3_CONTRIBUTOR_NAMES = ['reflections'] as const;

/**
 * Every domain that owns persisted content. The completeness test asserts each of
 * these has both an export and an erasure contributor, which is what stops FR-8.2
 * decaying silently as the schema grows.
 */
export const ALL_CONTRIBUTOR_NAMES = [
  ...UNIT_1_CONTRIBUTOR_NAMES,
  ...UNIT_2_CONTRIBUTOR_NAMES,
  ...UNIT_3_CONTRIBUTOR_NAMES,
] as const;

let registered = false;

export function registerAllContributors(registry: ContributorRegistry = contributorRegistry): void {
  if (registry === contributorRegistry) {
    if (registered) return;
    registered = true;
  }

  registry.registerExport(createTaskExportContributor());
  registry.registerErasure(createTaskErasureContributor());

  registry.registerExport(createGoalExportContributor());
  registry.registerErasure(createGoalErasureContributor());

  registry.registerExport(createAccountExportContributor());
  registry.registerErasure(createAccountErasureContributor());

  // Unit 2
  //
  // ORDERING MATTERS FOR ERASURE. Attachments must be erased BEFORE the journal:
  // the attachment contributor deletes binaries from disk by reading their metadata,
  // and deleting entries first would cascade those rows away and strand the files.
  // The registry preserves registration order for exactly this reason.
  registry.registerExport(createAttachmentExportContributor());
  registry.registerErasure(createAttachmentErasureContributor());

  registry.registerExport(createJournalExportContributor());
  registry.registerErasure(createJournalErasureContributor());

  // Unit 3
  registry.registerExport(createReflectionExportContributor());
  registry.registerErasure(createReflectionErasureContributor());
}
