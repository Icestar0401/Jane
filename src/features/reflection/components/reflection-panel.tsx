'use client';

/**
 * ReflectionPanel — S12, S13, S14. Replaces the Unit 1 placeholders on all four views.
 *
 * The S13 guard is the interesting part: regenerating over a reflection the user has
 * edited surfaces `EditWouldBeLost`, which the UI turns into an explicit confirmation.
 * It is never silently overwritten.
 *
 * The S14 states are all distinguishable to the user: an empty period says there is
 * nothing to reflect on, a failure says nothing was changed, and neither looks like
 * the other.
 */
import { useState, useTransition } from 'react';
import {
  deleteReflectionAction,
  editReflectionAction,
  generateReflectionAction,
} from '@/app/actions/reflection-actions';
import type { ActionResult } from '@/app/actions/action-result';
import type { ReflectionRecord } from '@/features/reflection/reflection-repository';
import type { Horizon } from '@/shared/period/period';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ErrorBanner } from '@/components/error-banner';

interface Props {
  readonly horizon: Horizon;
  readonly anchorDate: string;
  readonly periodLabel: string;
  readonly reflection: ReflectionRecord | null;
}

export function ReflectionPanel({ horizon, anchorDate, periodLabel, reflection }: Props) {
  const [failure, setFailure] = useState<ActionResult<unknown> | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  const [summary, setSummary] = useState(reflection?.body.summary ?? '');
  const [patterns, setPatterns] = useState(reflection?.body.patterns ?? '');
  const [adjustments, setAdjustments] = useState(reflection?.body.suggestedAdjustments ?? '');

  const generate = (confirmOverwriteEdits: boolean) => {
    startTransition(async () => {
      const result = await generateReflectionAction({
        horizon,
        anchorDate,
        confirmOverwriteEdits,
      });

      // S13: the user has edited this. Ask before discarding their words.
      if (!result.ok && result.error.kind === 'EditWouldBeLost') {
        setConfirmOverwrite(true);
        setFailure(null);
        return;
      }

      setFailure(result.ok ? null : result);
      if (result.ok) setEditing(false);
    });
  };

  return (
    <section
      aria-labelledby={`reflection-${horizon}-heading`}
      data-testid={`${horizon}-reflection-panel`}
      className="space-y-2 rounded border border-line bg-surface p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`reflection-${horizon}-heading`} className="text-sm font-semibold">
          Reflection
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            data-testid={`reflection-generate-${horizon}-button`}
            onClick={() => generate(false)}
            className="rounded bg-accent px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
          >
            {pending ? 'Reflecting…' : reflection ? 'Regenerate' : 'Reflect'}
          </button>
          {reflection ? (
            <>
              <button
                type="button"
                disabled={pending}
                data-testid={`reflection-edit-${horizon}-button`}
                onClick={() => setEditing((v) => !v)}
                className="rounded border border-line px-2 py-1 text-xs"
              >
                {editing ? 'Cancel' : 'Edit'}
              </button>
              <button
                type="button"
                disabled={pending}
                data-testid={`reflection-delete-${horizon}-button`}
                onClick={() =>
                  startTransition(async () => {
                    const result = await deleteReflectionAction({ id: reflection.id });
                    setFailure(result.ok ? null : result);
                  })
                }
                className="rounded border border-line px-2 py-1 text-xs text-danger"
              >
                Delete
              </button>
            </>
          ) : null}
        </div>
      </div>

      {failure && !failure.ok ? (
        <div data-testid={`reflection-${horizon}-error`}>
          <ErrorBanner error={failure.error} message={failure.message} />
          {/* S14: make it explicit that nothing was lost. */}
          {['AiUnavailable', 'AiTimeout', 'MalformedAiResponse'].includes(failure.error.kind) &&
          reflection ? (
            <p className="mt-1 text-xs text-ink-muted">
              Your existing reflection is unchanged.
            </p>
          ) : null}
        </div>
      ) : null}

      {!reflection ? (
        <p className="text-sm text-ink-muted">
          No reflection for {periodLabel} yet.
        </p>
      ) : editing ? (
        <div className="space-y-2">
          {(
            [
              ['Summary', summary, setSummary, 'summary'],
              ['Patterns', patterns, setPatterns, 'patterns'],
              ['Suggested adjustments', adjustments, setAdjustments, 'adjustments'],
            ] as const
          ).map(([label, value, setValue, key]) => (
            <label key={key} className="block">
              <span className="text-xs font-medium text-ink-muted">{label}</span>
              <textarea
                value={value}
                rows={4}
                data-testid={`reflection-edit-${key}-input`}
                onChange={(event) => setValue(event.target.value)}
                className="mt-1 w-full rounded border border-line px-2 py-1 text-sm"
              />
            </label>
          ))}
          <button
            type="button"
            disabled={pending || !summary.trim() || !patterns.trim() || !adjustments.trim()}
            data-testid="reflection-edit-save-button"
            onClick={() =>
              startTransition(async () => {
                const result = await editReflectionAction({
                  id: reflection.id,
                  summary,
                  patterns,
                  suggestedAdjustments: adjustments,
                });
                setFailure(result.ok ? null : result);
                if (result.ok) setEditing(false);
              })
            }
            className="rounded bg-accent px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
          >
            Save my version
          </button>
        </div>
      ) : (
        <article className="space-y-3 text-sm">
          <ReflectionSection title="Summary" body={reflection.body.summary} testId="summary" />
          <ReflectionSection title="Patterns" body={reflection.body.patterns} testId="patterns" />
          <ReflectionSection
            title="Suggested adjustments"
            body={reflection.body.suggestedAdjustments}
            testId="adjustments"
          />

          {/* FR-6.7 provenance, and S13's edited marker. */}
          <footer className="text-xs text-ink-muted" data-testid="reflection-provenance">
            {reflection.isUserEdited ? 'Edited by you · ' : ''}
            generated {reflection.generatedAt.toLocaleString()} by {reflection.modelId}
          </footer>
        </article>
      )}

      <ConfirmDialog
        open={confirmOverwrite}
        title="Regenerate and discard your edits?"
        message="You have edited this reflection. Regenerating replaces it with new model output and your version will be lost."
        confirmLabel="Discard my edits and regenerate"
        onConfirm={() => {
          setConfirmOverwrite(false);
          generate(true);
        }}
        onCancel={() => setConfirmOverwrite(false)}
      />
    </section>
  );
}

function ReflectionSection({
  title,
  body,
  testId,
}: {
  readonly title: string;
  readonly body: string;
  readonly testId: string;
}) {
  return (
    <div data-testid={`reflection-section-${testId}`}>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</h3>
      <p className="mt-1 whitespace-pre-wrap">{body}</p>
    </div>
  );
}
