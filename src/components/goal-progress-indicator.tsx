/**
 * GoalProgressIndicator — GR-8.
 *
 * The prop is the discriminated union from Algorithm 3, not a number. That is
 * what makes GR-8 structurally impossible to violate: there is no code path here
 * that can render a zero-width bar for a goal with no linked tasks, because the
 * `noLinkedTasks` variant carries no fraction to render.
 *
 * Zero percent asserts that work exists and none is done. "No linked tasks"
 * asserts that no work has been attached. Different statements, and conflating
 * them would misrepresent the user's own record back to them.
 */
import type { GoalProgress } from '@/features/goals/goal-component';

export function GoalProgressIndicator({
  goalId,
  progress,
}: {
  readonly goalId: string;
  readonly progress: GoalProgress;
}) {
  if (progress.kind === 'noLinkedTasks') {
    return (
      <span
        data-testid={`goal-progress-${goalId}-no-tasks`}
        className="text-xs text-ink-muted italic"
      >
        No linked tasks
      </span>
    );
  }

  const percent = Math.round(progress.fraction * 100);

  return (
    <span
      data-testid={`goal-progress-${goalId}`}
      className="inline-flex items-center gap-2 text-xs text-ink-muted"
    >
      <span
        role="progressbar"
        aria-valuenow={progress.completed}
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-label={`${progress.completed} of ${progress.total} tasks complete`}
        data-testid={`goal-progress-${goalId}-bar`}
        className="block h-1.5 w-24 overflow-hidden rounded bg-line"
      >
        <span className="block h-full bg-accent" style={{ width: `${percent}%` }} />
      </span>
      {/* Never colour alone: the count is always stated. */}
      <span>
        {progress.completed} of {progress.total}
      </span>
    </span>
  );
}
