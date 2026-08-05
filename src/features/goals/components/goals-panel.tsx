'use client';

/**
 * GoalsPanel — S3, S4.
 *
 * Deletion has two distinct failure modes and they are presented differently:
 *
 * - GR-5 DeletionBlocked (child goals): an ERROR naming the blocking children.
 *   No confirm option, because the action genuinely cannot proceed.
 * - GR-6 NeedsConfirmation (linked tasks): a confirmation, after which tasks are
 *   unlinked and kept.
 *
 * Conflating the two would tell the user they can force something they cannot.
 */
import { useState, useTransition } from 'react';
import {
  createGoalAction,
  deleteGoalAction,
  setGoalCompleteAction,
} from '@/app/actions/goal-actions';
import type { ActionResult } from '@/app/actions/action-result';
import type { GoalRecord } from '@/features/goals/goal-repository';
import type { GoalProgress } from '@/features/goals/goal-component';
import type { GoalScope } from '@/shared/period/period';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ErrorBanner } from '@/components/error-banner';
import { GoalProgressIndicator } from '@/components/goal-progress-indicator';

export interface GoalWithProgress {
  readonly goal: GoalRecord;
  readonly progress: GoalProgress;
}

interface Props {
  readonly heading: string;
  readonly scope: GoalScope;
  readonly periodStart: string;
  readonly goals: readonly GoalWithProgress[];
}

export function GoalsPanel({ heading, scope, periodStart, goals }: Props) {
  const [failure, setFailure] = useState<ActionResult<unknown> | null>(null);
  const [confirming, setConfirming] = useState<{ id: string; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [newTitle, setNewTitle] = useState('');

  const report = (result: ActionResult<unknown>) => setFailure(result.ok ? null : result);

  const requestDelete = (id: string) => {
    startTransition(async () => {
      const result = await deleteGoalAction({ id, confirmed: false });
      if (!result.ok && result.error.kind === 'NeedsConfirmation') {
        // GR-6: confirmable.
        setConfirming({ id, message: result.message });
        setFailure(null);
        return;
      }
      // GR-5 DeletionBlocked lands here and is shown as an error, with no
      // confirm affordance.
      report(result);
    });
  };

  const confirmDelete = () => {
    const target = confirming;
    if (!target) return;
    setConfirming(null);
    startTransition(async () => report(await deleteGoalAction({ id: target.id, confirmed: true })));
  };

  const addGoal = () => {
    const title = newTitle.trim();
    if (title.length < 1 || title.length > 200) return;
    startTransition(async () => {
      const result = await createGoalAction({ title, scope, periodStart });
      report(result);
      if (result.ok) setNewTitle('');
    });
  };

  return (
    <section aria-labelledby={`goals-${scope}-heading`} className="space-y-2">
      <h2 id={`goals-${scope}-heading`} className="text-sm font-semibold">
        {heading}
      </h2>

      {failure && !failure.ok ? (
        <ErrorBanner error={failure.error} message={failure.message} />
      ) : null}

      <ul
        data-testid={`goals-panel-${scope}`}
        className="divide-y divide-line rounded border border-line bg-surface"
      >
        {goals.length === 0 ? (
          <li className="px-3 py-3 text-sm text-ink-muted">No goals set.</li>
        ) : (
          goals.map(({ goal, progress }) => (
            <li
              key={goal.id}
              data-testid={`goal-row-${goal.id}`}
              className="flex flex-wrap items-center gap-3 px-3 py-2"
            >
              <input
                type="checkbox"
                checked={goal.completedAt !== null}
                disabled={pending}
                aria-label={`Mark goal "${goal.title}" complete`}
                data-testid={`goal-row-${goal.id}-checkbox`}
                onChange={(event) =>
                  startTransition(async () =>
                    report(
                      await setGoalCompleteAction({ id: goal.id, complete: event.target.checked }),
                    ),
                  )
                }
                className="size-4"
              />
              <span
                className={[
                  'flex-1 text-sm',
                  goal.completedAt !== null ? 'text-ink-muted line-through' : '',
                ].join(' ')}
              >
                {goal.title}
              </span>

              {/* GR-8: a union-typed prop, so no-linked-tasks cannot render as 0%. */}
              <GoalProgressIndicator goalId={goal.id} progress={progress} />

              <button
                type="button"
                disabled={pending}
                data-testid={`goal-row-${goal.id}-delete-button`}
                onClick={() => requestDelete(goal.id)}
                className="rounded border border-line px-2 py-0.5 text-xs text-danger hover:bg-danger/5"
              >
                Delete
              </button>
            </li>
          ))
        )}
      </ul>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          addGoal();
        }}
        className="flex gap-2"
      >
        <label className="flex-1">
          <span className="sr-only">New {scope} goal</span>
          <input
            type="text"
            value={newTitle}
            placeholder={`Add a ${scope} goal…`}
            data-testid={`goal-quick-add-${scope}-input`}
            onChange={(event) => setNewTitle(event.target.value)}
            className="w-full rounded border border-line px-3 py-1.5 text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={pending || newTitle.trim().length === 0}
          data-testid={`goal-quick-add-${scope}-submit-button`}
          className="rounded border border-line px-3 py-1.5 text-sm hover:bg-surface-muted disabled:opacity-50"
        >
          Add
        </button>
      </form>

      <ConfirmDialog
        open={confirming !== null}
        title="Delete this goal?"
        message={confirming?.message ?? ''}
        confirmLabel="Delete goal"
        onConfirm={confirmDelete}
        onCancel={() => setConfirming(null)}
      />
    </section>
  );
}
