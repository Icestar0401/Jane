'use client';

/**
 * TagInput — S9, TG-1 to TG-5.
 *
 * Autocomplete from tags already used (TG-5). Without it you accidentally create
 * "tired", "Tired", and "very tired" and fragment your own vocabulary. Lower-casing
 * on save handles the first case; suggestions handle the rest.
 */
import { useMemo, useState } from 'react';
import { MAX_TAGS_PER_ENTRY } from '@/shared/config/config';

interface Props {
  readonly value: readonly string[];
  readonly suggestions: readonly { name: string; usageCount: number }[];
  readonly onChange: (tags: string[]) => void;
  readonly disabled?: boolean;
}

export function TagInput({ value, suggestions, onChange, disabled = false }: Props) {
  const [draft, setDraft] = useState('');

  const atLimit = value.length >= MAX_TAGS_PER_ENTRY;

  const filtered = useMemo(() => {
    const q = draft.trim().toLowerCase();
    return suggestions
      .filter((s) => !value.includes(s.name))
      .filter((s) => (q === '' ? true : s.name.includes(q)))
      .slice(0, 8);
  }, [draft, suggestions, value]);

  const commit = (raw: string) => {
    const name = raw.trim().toLowerCase();
    if (name === '' || value.includes(name) || atLimit) return;
    onChange([...value, name]);
    setDraft('');
  };

  return (
    <div data-testid="tag-input" className="space-y-1">
      <label htmlFor="tag-input-field" className="block text-xs font-medium text-ink-muted">
        Tags {atLimit ? `(limit of ${MAX_TAGS_PER_ENTRY} reached)` : ''}
      </label>

      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-1">
          {value.map((tag) => (
            <li
              key={tag}
              data-testid={`tag-input-chip-${tag}`}
              className="flex items-center gap-1 rounded bg-surface-muted px-2 py-0.5 text-xs"
            >
              {tag}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remove tag ${tag}`}
                data-testid={`tag-input-remove-${tag}`}
                onClick={() => onChange(value.filter((t) => t !== tag))}
                className="text-ink-muted hover:text-danger"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <input
        id="tag-input-field"
        type="text"
        value={draft}
        disabled={disabled || atLimit}
        placeholder={atLimit ? '' : 'Add a tag, then Enter'}
        data-testid="tag-input-field"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ',') {
            event.preventDefault();
            commit(draft);
          }
        }}
        className="w-full rounded border border-line px-2 py-1 text-sm"
      />

      {filtered.length > 0 && !atLimit ? (
        <ul className="flex flex-wrap gap-1">
          {filtered.map((s) => (
            <li key={s.name}>
              <button
                type="button"
                disabled={disabled}
                data-testid={`tag-input-suggestion-${s.name}`}
                onClick={() => commit(s.name)}
                className="rounded border border-line px-2 py-0.5 text-xs text-ink-muted hover:bg-surface-muted"
              >
                {s.name}
                <span className="ml-1 opacity-60">{s.usageCount}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
