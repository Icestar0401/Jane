'use client';

/**
 * Data ownership UI — S16.
 *
 * Export downloads a JSON bundle. Erasure requires typing an exact phrase, not just
 * clicking a confirm button: FR-8.3 is irreversible and permanent, and a single
 * mis-click should not be able to destroy years of personal writing.
 */
import { useState, useTransition } from 'react';
import { eraseAllDataAction, exportAllDataAction } from '@/app/actions/reflection-actions';
import type { ActionResult } from '@/app/actions/action-result';
import { ErrorBanner } from '@/components/error-banner';

const ACKNOWLEDGEMENT = 'I understand this permanently deletes everything';

export function DataPanel() {
  const [failure, setFailure] = useState<ActionResult<unknown> | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [pending, startTransition] = useTransition();

  const doExport = () =>
    startTransition(async () => {
      const result = await exportAllDataAction();
      if (!result.ok) {
        setFailure(result);
        return;
      }
      setFailure(null);

      const blob = new Blob([JSON.stringify(result.value, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `daily-planner-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const sections = Object.keys(result.value.data).join(', ');
      setStatus(`Exported: ${sections}.`);
    });

  const doErase = () =>
    startTransition(async () => {
      const result = await eraseAllDataAction(typed);
      if (!result.ok) {
        setFailure(result);
        return;
      }
      setFailure(null);
      setTyped('');
      setStatus(
        `Erased ${result.value.erased.join(', ')} and ${result.value.binariesDeleted} attachment ${
          result.value.binariesDeleted === 1 ? 'file' : 'files'
        }.`,
      );
    });

  return (
    <div data-testid="data-panel" className="space-y-6">
      {failure && !failure.ok ? (
        <ErrorBanner error={failure.error} message={failure.message} />
      ) : null}

      {status ? (
        <p role="status" data-testid="data-panel-status" className="text-sm text-ink-muted">
          {status}
        </p>
      ) : null}

      <section className="space-y-2 rounded border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold">Export everything</h2>
        <p className="text-sm text-ink-muted">
          Downloads every task, goal, journal entry, mood, tag, attachment, and reflection as a
          single JSON file. Attachment files are included, base64 encoded. Your password hash and
          session tokens are deliberately excluded.
        </p>
        <button
          type="button"
          disabled={pending}
          data-testid="export-all-button"
          onClick={doExport}
          className="rounded bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? 'Preparing…' : 'Export my data'}
        </button>
      </section>

      <section className="space-y-2 rounded border border-danger/40 bg-danger/5 p-4">
        <h2 className="text-sm font-semibold text-danger">Erase everything</h2>
        <p className="text-sm">
          This permanently deletes all of your tasks, goals, journal entries, moods, tags,
          attachments, and reflections. It is not a hidden or recoverable delete. Your account
          itself is kept so you can still sign in.
        </p>
        <p className="text-sm text-ink-muted">
          Consider exporting first. To confirm, type the phrase below exactly.
        </p>
        <p className="rounded bg-surface px-2 py-1 font-mono text-xs">{ACKNOWLEDGEMENT}</p>

        <label className="block">
          <span className="sr-only">Type the confirmation phrase</span>
          <input
            type="text"
            value={typed}
            data-testid="erase-confirm-input"
            onChange={(event) => setTyped(event.target.value)}
            className="w-full rounded border border-line px-3 py-2 text-sm"
          />
        </label>

        <button
          type="button"
          disabled={pending || typed !== ACKNOWLEDGEMENT}
          data-testid="erase-all-button"
          onClick={doErase}
          className="rounded bg-danger px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          Permanently erase everything
        </button>
      </section>
    </div>
  );
}
