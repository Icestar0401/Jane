'use client';

/**
 * TaskList, TaskRow, TaskQuickAdd — S1.
 *
 * Reordering submits the COMPLETE ordered set (TR-9), so a partial order cannot
 * be sent. Drag has a keyboard alternative (move up / move down) per the
 * accessibility measures.
 */
import { useState, useTransition } from 'react';
import {
  createTaskAction,
  deleteTaskAction,
  moveTaskAction,
  reorderTasksAction,
  setTaskCompleteAction,
} from '@/app/actions/task-actions';
import type { ActionResult } from '@/app/actions/action-result';
import type { TaskRecord } from '@/features/tasks/task-repository';
import { ErrorBanner } from '@/components/error-banner';

interface TaskListProps {
  readonly date: string;
  readonly tasks: readonly TaskRecord[];
}

export function TaskList({ date, tasks }: TaskListProps) {
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<ActionResult<unknown> | null>(null);

  const report = (result: ActionResult<unknown>) => {
    setFailure(result.ok ? null : result);
  };

  const move = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= tasks.length) return;
    const ordered = tasks.map((t) => t.id);
    const a = ordered[index];
    const b = ordered[next];
    if (!a || !b) return;
    ordered[index] = b;
    ordered[next] = a;
    // TR-9: the complete set.
    startTransition(async () => report(await reorderTasksAction({ date, orderedIds: ordered })));
  };

  return (
    <section aria-labelledby="task-list-heading" className="space-y-3">
      <h2 id="task-list-heading" className="text-sm font-semibold">
        Tasks
      </h2>

      {failure && !failure.ok ? (
        <ErrorBanner error={failure.error} message={failure.message} />
      ) : null}

      <ul data-testid="task-list" className="divide-y divide-line rounded border border-line bg-surface">
        {tasks.length === 0 ? (
          <li className="px-3 py-3 text-sm text-ink-muted">Nothing planned yet.</li>
        ) : (
          tasks.map((task, index) => (
            <TaskRow
              key={task.id}
              task={task}
              disabled={pending}
              onMoveUp={() => move(index, -1)}
              onMoveDown={() => move(index, 1)}
              onResult={report}
            />
          ))
        )}
      </ul>

      <TaskQuickAdd date={date} onResult={report} />
    </section>
  );
}

function TaskRow({
  task,
  disabled,
  onMoveUp,
  onMoveDown,
  onResult,
}: {
  readonly task: TaskRecord;
  readonly disabled: boolean;
  readonly onMoveUp: () => void;
  readonly onMoveDown: () => void;
  readonly onResult: (r: ActionResult<unknown>) => void;
}) {
  const [pending, startTransition] = useTransition();
  const complete = task.completedAt !== null;

  return (
    <li data-testid={`task-row-${task.id}`} className="flex items-center gap-3 px-3 py-2">
      <input
        type="checkbox"
        checked={complete}
        disabled={disabled || pending}
        aria-label={complete ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
        data-testid={`task-row-${task.id}-checkbox`}
        onChange={(event) =>
          startTransition(async () =>
            onResult(await setTaskCompleteAction({ id: task.id, complete: event.target.checked })),
          )
        }
        className="size-4"
      />

      <span
        data-testid={`task-row-${task.id}-title`}
        className={['flex-1 text-sm', complete ? 'text-ink-muted line-through' : ''].join(' ')}
      >
        {task.title}
      </span>

      {/* Keyboard alternative to drag-reorder. */}
      <button
        type="button"
        onClick={onMoveUp}
        aria-label={`Move "${task.title}" up`}
        data-testid={`task-row-${task.id}-move-up-button`}
        className="rounded border border-line px-1.5 text-xs hover:bg-surface-muted"
      >
        ↑
      </button>
      <button
        type="button"
        onClick={onMoveDown}
        aria-label={`Move "${task.title}" down`}
        data-testid={`task-row-${task.id}-move-down-button`}
        className="rounded border border-line px-1.5 text-xs hover:bg-surface-muted"
      >
        ↓
      </button>

      <label className="text-xs text-ink-muted">
        <span className="sr-only">Move &quot;{task.title}&quot; to another date</span>
        <input
          type="date"
          defaultValue={task.plannedDate}
          data-testid={`task-row-${task.id}-date-input`}
          onChange={(event) => {
            if (!event.target.value) return;
            startTransition(async () =>
              onResult(await moveTaskAction({ id: task.id, destination: event.target.value })),
            );
          }}
          className="rounded border border-line px-1 py-0.5"
        />
      </label>

      <button
        type="button"
        disabled={disabled || pending}
        data-testid={`task-row-${task.id}-delete-button`}
        aria-label={`Delete "${task.title}"`}
        onClick={() =>
          startTransition(async () => onResult(await deleteTaskAction({ id: task.id })))
        }
        className="rounded border border-line px-2 py-0.5 text-xs text-danger hover:bg-danger/5"
      >
        Delete
      </button>
    </li>
  );
}

function TaskQuickAdd({
  date,
  onResult,
}: {
  readonly date: string;
  readonly onResult: (r: ActionResult<unknown>) => void;
}) {
  const [title, setTitle] = useState('');
  const [pending, startTransition] = useTransition();

  // Client-side mirror of TR-1 and the 200-character bound, for immediate
  // feedback. The server check is the authoritative one (XR-2).
  const trimmed = title.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= 200;

  const submit = () => {
    if (!valid) return;
    startTransition(async () => {
      const result = await createTaskAction({ title: trimmed, plannedDate: date });
      onResult(result);
      if (result.ok) setTitle('');
    });
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex gap-2"
    >
      <label className="flex-1">
        <span className="sr-only">New task</span>
        <input
          type="text"
          value={title}
          maxLength={400}
          placeholder="Add a task…"
          data-testid="task-quick-add-input"
          onChange={(event) => setTitle(event.target.value)}
          className="w-full rounded border border-line px-3 py-2 text-sm"
        />
      </label>
      <button
        type="submit"
        disabled={!valid || pending}
        data-testid="task-quick-add-submit-button"
        className="rounded bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        Add
      </button>
    </form>
  );
}
