/**
 * Export and erasure contributors for tasks (Q3:A, FR-8.1, FR-8.2).
 *
 * Registered in Unit 1 even though DataPortabilityComponent, which consumes
 * them, arrives in Unit 3. This is the resolution to Conflict B: registering as
 * each domain is built avoids a Unit 3 pass touching all seven domains, which is
 * exactly the kind of sprawling change that misses one.
 */
import type { ErasureContributor, ExportContributor } from '@/shared/portability/contributor-registry';
import { taskRepository, type TaskRepository } from './task-repository';

export function createTaskExportContributor(
  repo: TaskRepository = taskRepository,
): ExportContributor {
  return {
    name: 'tasks',
    async collect() {
      const tasks = await repo.listAll();
      return tasks.map((t) => ({
        id: t.id,
        title: t.title,
        notes: t.notes,
        plannedDate: t.plannedDate,
        completedAt: t.completedAt?.toISOString() ?? null,
        position: t.position,
        goalId: t.goalId,
      }));
    },
  };
}

export function createTaskErasureContributor(
  repo: TaskRepository = taskRepository,
): ErasureContributor {
  return {
    name: 'tasks',
    async erase() {
      // FR-8.3: genuine deletion, not a soft-delete flag.
      await repo.deleteAll();
    },
  };
}
