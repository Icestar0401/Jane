'use client';

/**
 * DayEntriesPanel — S9, S10, S11. Replaces the Unit 1 placeholder.
 *
 * This and the search UI are the only two Unit 1 files Unit 2 touches, exactly as
 * `unit-of-work-dependency.md` predicted.
 */
import { useState, useTransition } from 'react';
import {
  attachFileAction,
  createEntryAction,
  deleteAttachmentAction,
  deleteEntryAction,
  setEntryMoodAction,
  setEntryTagsAction,
  updateEntryBodyAction,
} from '@/app/actions/journal-actions';
import type { ActionResult } from '@/app/actions/action-result';
import { MAX_ATTACHMENT_BYTES } from '@/shared/config/config';
import type { AttachmentRecord } from '@/features/attachments/attachment-repository';
import { isPreviewableImage } from '@/features/attachments/attachment-component';
import type { EntryWithDetail } from '@/features/journal/journal-repository';
import { ErrorBanner } from '@/components/error-banner';
import { MoodBadge, MoodSelector } from './mood-selector';
import { TagInput } from './tag-input';

export interface EntryView extends EntryWithDetail {
  readonly renderedHtml: string;
  readonly attachments: readonly AttachmentRecord[];
}

interface Props {
  readonly date: string;
  readonly entries: readonly EntryView[];
  readonly tagSuggestions: readonly { name: string; usageCount: number }[];
}

export function DayEntriesPanel({ date, entries, tagSuggestions }: Props) {
  const [failure, setFailure] = useState<ActionResult<unknown> | null>(null);
  const report = (r: ActionResult<unknown>) => setFailure(r.ok ? null : r);

  return (
    <section aria-labelledby="day-entries-heading" data-testid="day-entries-panel" className="space-y-3">
      <h2 id="day-entries-heading" className="text-sm font-semibold">
        Journal
      </h2>

      {failure && !failure.ok ? (
        <ErrorBanner error={failure.error} message={failure.message} />
      ) : null}

      <ul data-testid="day-entries-list" className="space-y-3">
        {entries.length === 0 ? (
          <li className="rounded border border-line bg-surface px-3 py-3 text-sm text-ink-muted">
            Nothing written for this day yet.
          </li>
        ) : (
          entries.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              tagSuggestions={tagSuggestions}
              onResult={report}
            />
          ))
        )}
      </ul>

      <EntryComposer date={date} tagSuggestions={tagSuggestions} onResult={report} />
    </section>
  );
}

function EntryCard({
  entry,
  tagSuggestions,
  onResult,
}: {
  readonly entry: EntryView;
  readonly tagSuggestions: readonly { name: string; usageCount: number }[];
  readonly onResult: (r: ActionResult<unknown>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(entry.bodyMarkdown);
  const [pending, startTransition] = useTransition();

  return (
    <li data-testid={`entry-card-${entry.id}`} className="rounded border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <time dateTime={entry.writtenAt.toISOString()}>
          {entry.writtenAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </time>
        <MoodBadge mood={entry.moodRating} />
        {entry.tags.map((tag) => (
          <span key={tag} data-testid={`entry-card-${entry.id}-tag-${tag}`} className="opacity-80">
            #{tag}
          </span>
        ))}
      </div>

      {editing ? (
        <div className="mt-2 space-y-2">
          <textarea
            value={body}
            rows={6}
            data-testid={`entry-card-${entry.id}-body-input`}
            onChange={(event) => setBody(event.target.value)}
            className="w-full rounded border border-line px-2 py-1 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending || body.trim().length === 0}
              data-testid={`entry-card-${entry.id}-save-button`}
              onClick={() =>
                startTransition(async () => {
                  const result = await updateEntryBodyAction({ id: entry.id, bodyMarkdown: body });
                  onResult(result);
                  if (result.ok) setEditing(false);
                })
              }
              className="rounded bg-accent px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setBody(entry.bodyMarkdown);
                setEditing(false);
              }}
              className="rounded border border-line px-3 py-1 text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div
          data-testid="rendered-markdown"
          className="prose-sm mt-2 space-y-2 text-sm [&_a]:underline [&_code]:rounded [&_code]:bg-surface-muted [&_code]:px-1 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-2"
          // Safe by construction, not by cleanup: the parser has HTML disabled
          // (MR-2), so no raw HTML was ever produced from user input.
          dangerouslySetInnerHTML={{ __html: entry.renderedHtml }}
        />
      )}

      <MoodSelector
        value={entry.moodRating}
        disabled={pending}
        onChange={(value) =>
          startTransition(async () =>
            onResult(await setEntryMoodAction({ id: entry.id, moodRating: value })),
          )
        }
      />

      <div className="mt-2">
        <TagInput
          value={entry.tags}
          suggestions={tagSuggestions}
          disabled={pending}
          onChange={(tags) =>
            startTransition(async () => onResult(await setEntryTagsAction({ id: entry.id, tags })))
          }
        />
      </div>

      <AttachmentList
        entryId={entry.id}
        attachments={entry.attachments}
        onResult={onResult}
      />

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          data-testid={`entry-card-${entry.id}-edit-button`}
          onClick={() => setEditing((v) => !v)}
          className="rounded border border-line px-2 py-0.5 text-xs"
        >
          {editing ? 'Stop editing' : 'Edit'}
        </button>
        <button
          type="button"
          disabled={pending}
          data-testid={`entry-card-${entry.id}-delete-button`}
          onClick={() =>
            startTransition(async () => onResult(await deleteEntryAction({ id: entry.id })))
          }
          className="rounded border border-line px-2 py-0.5 text-xs text-danger"
        >
          Delete
        </button>
      </div>
    </li>
  );
}

function AttachmentList({
  entryId,
  attachments,
  onResult,
}: {
  readonly entryId: string;
  readonly attachments: readonly AttachmentRecord[];
  readonly onResult: (r: ActionResult<unknown>) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [localError, setLocalError] = useState<string | null>(null);

  const upload = (file: File) => {
    // Client-side courtesy check. AT-2's server check is authoritative.
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setLocalError(
        `That file is ${(file.size / 1024 / 1024).toFixed(1)}MB. The limit is 25.0MB.`,
      );
      return;
    }
    setLocalError(null);
    const formData = new FormData();
    formData.set('entryId', entryId);
    formData.set('file', file);
    startTransition(async () => onResult(await attachFileAction(formData)));
  };

  return (
    <div className="mt-2 space-y-1" data-testid="attachment-list">
      {attachments.length > 0 ? (
        <ul className="space-y-1">
          {attachments.map((a) => (
            <li
              key={a.id}
              data-testid={`attachment-item-${a.id}`}
              className="flex items-center gap-2 text-xs"
            >
              {isPreviewableImage(a.contentType) ? (
                // AT-7, Q8:A: full inline preview. The route still serves
                // download-only headers (AT-6); an <img> renders the bytes without
                // the server serving them as a document.
                <img
                  src={`/attachments/${a.id}`}
                  alt={a.filename}
                  data-testid={`attachment-image-${a.id}`}
                  className="max-h-64 rounded border border-line"
                />
              ) : (
                <a
                  href={`/attachments/${a.id}`}
                  data-testid={`attachment-download-${a.id}`}
                  className="underline"
                >
                  {a.filename}
                </a>
              )}
              <span className="text-ink-muted">{(a.sizeBytes / 1024).toFixed(0)}KB</span>
              <button
                type="button"
                disabled={pending}
                aria-label={`Delete attachment ${a.filename}`}
                data-testid={`attachment-item-${a.id}-delete-button`}
                onClick={() =>
                  startTransition(async () => onResult(await deleteAttachmentAction({ id: a.id })))
                }
                className="text-danger"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <label data-testid="attachment-picker" className="block text-xs text-ink-muted">
        <span className="sr-only">Attach a file</span>
        <input
          type="file"
          disabled={pending}
          data-testid="attachment-picker-input"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) upload(file);
            event.target.value = '';
          }}
          className="text-xs"
        />
      </label>

      {localError ? (
        <p role="alert" data-testid="attachment-picker-error" className="text-xs text-danger">
          {localError}
        </p>
      ) : null}
    </div>
  );
}

function EntryComposer({
  date,
  tagSuggestions,
  onResult,
}: {
  readonly date: string;
  readonly tagSuggestions: readonly { name: string; usageCount: number }[];
  readonly onResult: (r: ActionResult<unknown>) => void;
}) {
  const [body, setBody] = useState('');
  const [mood, setMood] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [entryDate, setEntryDate] = useState(date);
  const [pending, startTransition] = useTransition();

  const valid = body.trim().length > 0 && body.trim().length <= 50_000;

  return (
    <form
      data-testid="entry-composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid) return;
        startTransition(async () => {
          const result = await createEntryAction({
            entryDate,
            bodyMarkdown: body,
            moodRating: mood,
            tags,
          });
          onResult(result);
          if (result.ok) {
            setBody('');
            setMood(null);
            setTags([]);
          }
        });
      }}
      className="space-y-2 rounded border border-line bg-surface p-3"
    >
      <label className="block">
        <span className="text-xs font-medium text-ink-muted">How was your day?</span>
        <textarea
          value={body}
          rows={4}
          placeholder="Markdown supported. Headings, lists, bold, links, code."
          data-testid="entry-composer-body-input"
          onChange={(event) => setBody(event.target.value)}
          className="mt-1 w-full rounded border border-line px-2 py-1 text-sm"
        />
      </label>

      <MoodSelector value={mood} onChange={setMood} disabled={pending} />
      <TagInput value={tags} suggestions={tagSuggestions} onChange={setTags} disabled={pending} />

      <div className="flex flex-wrap items-center gap-2">
        {/* ER-4, Q6:B: an entry can be dated any day, so a missed day can be
            written up under the day it was about. */}
        <label className="text-xs text-ink-muted">
          Date{' '}
          <input
            type="date"
            value={entryDate}
            data-testid="entry-composer-date-input"
            onChange={(event) => setEntryDate(event.target.value)}
            className="rounded border border-line px-1 py-0.5"
          />
        </label>

        <button
          type="submit"
          disabled={!valid || pending}
          data-testid="entry-composer-submit-button"
          className="rounded bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? 'Saving…' : 'Save entry'}
        </button>
      </div>
    </form>
  );
}
