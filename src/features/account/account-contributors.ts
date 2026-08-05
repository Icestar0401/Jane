/**
 * Export and erasure contributors for the account (Q3:A, FR-8.1).
 *
 * The export deliberately EXCLUDES passwordHash and session tokens. FR-8.1 is
 * about the user taking their own data with them; a password hash is not useful
 * data to them and putting credential material into a file they may email to
 * themselves or store unencrypted is a needless exposure.
 *
 * Sessions are not exported at all — they are transient state, not user content.
 */
import type {
  ErasureContributor,
  ExportContributor,
} from '@/shared/portability/contributor-registry';
import { accountRepository, type AccountRepository } from './account-repository';

export function createAccountExportContributor(
  repo: AccountRepository = accountRepository,
): ExportContributor {
  return {
    name: 'account',
    async collect() {
      const accounts = await repo.listAllAccounts();
      // Only the username. No hash, no tokens.
      return accounts.map((a) => ({ id: a.id, username: a.username }));
    },
  };
}

/**
 * Erasure removes sessions but NOT the account itself.
 *
 * FR-8.2 is about erasing the user's content. Deleting the account would leave
 * the application unusable and unable to log in, with no registration flow to
 * recover through (FR-7.2, AR-6). The user keeps their way in; the content goes.
 * Recorded here because it is a deliberate narrowing worth being explicit about.
 */
export function createAccountErasureContributor(
  repo: AccountRepository = accountRepository,
): ErasureContributor {
  return {
    name: 'account',
    async erase() {
      await repo.deleteAllSessions();
    },
  };
}
