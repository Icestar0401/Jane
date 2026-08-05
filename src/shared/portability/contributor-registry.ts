/**
 * Contributor registry — Units Generation Q3:A, FR-8.1, FR-8.2.
 *
 * This is the mechanism that keeps export and erasure complete as the schema
 * grows. DataPortabilityComponent (Unit 3) iterates the registry and knows
 * nothing about individual domains. Adding an entity means registering a
 * contributor, and a test asserts every persisted model has one.
 *
 * Without this, a future entity that nobody remembered to add to the export
 * would silently break FR-8.2 — the failure would be a quietly incomplete
 * export rather than anything visible. With it, the failure is a failing test.
 *
 * Defined in Unit 1 with no consumer. Unit 3 supplies the consumer. This is the
 * documented resolution to Conflict B.
 */

export interface ExportContributor {
  /** Stable key used as the section name in the export bundle. */
  readonly name: string;
  /** Collects everything this domain owns, in a serialisable form. */
  collect(): Promise<unknown>;
}

export interface ErasureContributor {
  readonly name: string;
  /** Permanently removes everything this domain owns. Not a soft delete (FR-8.3). */
  erase(): Promise<void>;
}

export interface ContributorRegistry {
  registerExport(contributor: ExportContributor): void;
  registerErasure(contributor: ErasureContributor): void;
  allExport(): readonly ExportContributor[];
  allErasure(): readonly ErasureContributor[];
  /** Names registered on either side. Used by the completeness test. */
  registeredNames(): readonly string[];
}

class InMemoryContributorRegistry implements ContributorRegistry {
  private readonly exportContributors = new Map<string, ExportContributor>();
  private readonly erasureContributors = new Map<string, ErasureContributor>();

  registerExport(contributor: ExportContributor): void {
    if (this.exportContributors.has(contributor.name)) {
      // A duplicate name would silently overwrite a domain's export section,
      // which is exactly the kind of quiet data loss this registry exists to
      // prevent. A bug, so it throws (XR-1).
      throw new Error(`An export contributor named "${contributor.name}" is already registered.`);
    }
    this.exportContributors.set(contributor.name, contributor);
  }

  registerErasure(contributor: ErasureContributor): void {
    if (this.erasureContributors.has(contributor.name)) {
      throw new Error(`An erasure contributor named "${contributor.name}" is already registered.`);
    }
    this.erasureContributors.set(contributor.name, contributor);
  }

  allExport(): readonly ExportContributor[] {
    return [...this.exportContributors.values()];
  }

  /**
   * Returns contributors in REGISTRATION ORDER, and callers may rely on that.
   *
   * Some erasures have a genuine ordering dependency — attachment binaries must be
   * deleted while their metadata still exists, so attachments must be erased before
   * the journal entries that cascade those rows away. A Map preserves insertion
   * order, which is what makes this guarantee real rather than incidental.
   */
  allErasure(): readonly ErasureContributor[] {
    return [...this.erasureContributors.values()];
  }

  registeredNames(): readonly string[] {
    return [
      ...new Set([...this.exportContributors.keys(), ...this.erasureContributors.keys()]),
    ].sort();
  }
}

export const contributorRegistry: ContributorRegistry = new InMemoryContributorRegistry();

/** Test seam — lets a test start from an empty registry. */
export function createContributorRegistry(): ContributorRegistry {
  return new InMemoryContributorRegistry();
}
