/**
 * Export and erasure contributors for goals (Q3:A, FR-8.1, FR-8.2).
 */
import type { ErasureContributor, ExportContributor } from '@/shared/portability/contributor-registry';
import { goalRepository, type GoalRepository } from './goal-repository';

export function createGoalExportContributor(
  repo: GoalRepository = goalRepository,
): ExportContributor {
  return {
    name: 'goals',
    async collect() {
      const goals = await repo.listAll();
      return goals.map((g) => ({
        id: g.id,
        title: g.title,
        description: g.description,
        scope: g.scope,
        periodStart: g.periodStart,
        parentGoalId: g.parentGoalId,
        completedAt: g.completedAt?.toISOString() ?? null,
      }));
    },
  };
}

export function createGoalErasureContributor(
  repo: GoalRepository = goalRepository,
): ErasureContributor {
  return {
    name: 'goals',
    async erase() {
      // Detaches the hierarchy first: the schema uses Restrict on parent links
      // (GR-5), so a blanket delete would violate it.
      await repo.deleteAll();
    },
  };
}
