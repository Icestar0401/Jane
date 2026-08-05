'use client';

/**
 * CarriedOverPanel — S2, TR-6, TR-7.
 *
 * Renders NOTHING when there is no outstanding work (TR-7) — not an empty
 * section, not a "nothing outstanding" message. An empty panel would be visual
 * noise on the screen used most.
 *
 * Recent items are listed individually with their ORIGINAL planned date, so it is
 * clear what was actually promised when. Older items collapse behind a count
 * (TR-6, Q2:D): the count is always shown, so nothing is hidden — an unbounded
 * wall of stale tasks is how planners get abandoned.
 */
import { useState, useTransition } from 'react';
import { moveTaskAction, setTaskCompleteAction } from '@/app/actions/task-actions';
import type { ActionResult } from '@/app/actions/action-result';
import type { TaskRecord } from '@/features/tasks/task-repository';

interface Props {
  readonly today: string;
  readonly recent: readonly TaskRecord[];
  readonly older: readonly TaskRecord[];
  readonly olderCount: number;
}

export function CarriedOverPanel({ today, recent, older, olderCount }: Props) {
  const [expanded, setExpanded] = useState(false);

  // TR-7: absent, not empty.
  if (recent.length === 0 && olderCount === 0) return null;

  return (
    <section
      aria-labelledby="carried-over-heading"
      data-testid="carried-over-panel"
      className="space-y-2 rounded border border-line bg-surface p-3"
    >
      <h2 id="carried-over-heading" className="text-sm font-semibold">
        Not finished yet
      </h2>

      {recent.length > 0 ? (
        <ul data-testid="carried-over-recent-list" className="divide-y divide-line">
          {recent.map((task) => (
            <CarriedOverRow key={task.id} task={task} today={today} />
          ))}
        </ul>
      ) : null}

      {olderCount > 0 ? (
        <div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            data-testid="carried-over-older-toggle"
            className="text-xs text-ink-muted underline hover:text-ink"
          >
            <span data-testid="carried-over-older-count">
              {olderCount} older {olderCount === 1 ? 'task' : 'tasks'}
            </span>
            {expanded ? ' — hide' : ' — show'}
          </button>

          {expanded ? (
            <ul className="mt-2 divide-y divide-line">
              {older.map((task) => (
                <CarriedOverRow key={task.id} task={task} today={today} />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function CarriedOverRow({
  task,
  today,
}: {
  readonly task: TaskRecord;
  readonly today: string;
}) {
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);

  const report = (result: ActionResult<unknown>) => {
    setFailure(result.ok ? null : result.message);
  };

  return (
    <li data-testid={`carried-over-row-${task.id}`} className="flex items-center gap-3 py-2">
      <input
        type="checkbox"
        checked={false}
        disabled={pending}
        aria-label={`Mark "${task.title}" as done`}
        data-testid={`carried-over-row-${task.id}-checkbox`}
        onChange={() =>
          // TR-4: this records completion. The planned date is NOT rewritten to
          // today, so past days keep an honest record.
          startTransition(async () =>
            report(await setTaskCompleteAction({ id: task.id, complete: true })),
          )
        }
        className="size-4"
      />

      <span className="flex-1 text-sm">{task.title}</span>

      <span className="text-xs text-ink-muted" data-testid={`carried-over-row-${task.id}-date`}>
        planned {task.plannedDate}
      </span>

      <button
        type="button"
        disabled={pending}
        data-testid={`carried-over-row-${task.id}-bring-forward-button`}
        onClick={() =>
          startTransition(async () =>
            report(await moveTaskAction({ id: task.id, destination: today })),
          )
        }
        className="rounded border border-line px-2 py-0.5 text-xs hover:bg-surface-muted"
      >
        Bring to today
      </button>

      {failure ? (
        <span role="alert" className="text-xs text-danger">
          {failure}
        </span>
      ) : null}
    </li>
  );
}
