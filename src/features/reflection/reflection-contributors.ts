/**
 * Export and erasure contributors for reflections (Q3:A, FR-8.1).
 */
import type {
  ErasureContributor,
  ExportContributor,
} from '@/shared/portability/contributor-registry';
import { reflectionRepository, type ReflectionRepository } from './reflection-repository';

export function createReflectionExportContributor(
  repo: ReflectionRepository = reflectionRepository,
): ExportContributor {
  return {
    name: 'reflections',
    async collect() {
      const records = await repo.listAll();
      return records.map((r) => ({
        id: r.id,
        horizon: r.horizon,
        periodStart: r.periodStart,
        periodEnd: r.periodEnd,
        summary: r.body.summary,
        patterns: r.body.patterns,
        suggestedAdjustments: r.body.suggestedAdjustments,
        modelId: r.modelId,
        generatedAt: r.generatedAt.toISOString(),
        isUserEdited: r.isUserEdited,
        lastEditedAt: r.lastEditedAt?.toISOString() ?? null,
      }));
    },
  };
}

export function createReflectionErasureContributor(
  repo: ReflectionRepository = reflectionRepository,
): ErasureContributor {
  return {
    name: 'reflections',
    async erase() {
      await repo.deleteAll();
    },
  };
}
