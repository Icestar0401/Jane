'use client';

/**
 * MoodSelector — S10, MO-1, MO-2.
 *
 * "No mood" is a real, selectable state with its own Clear button, visually
 * distinct from Okay. MO-2 requires null never be read as 3, and a control with no
 * clear option would force a value onto every entry.
 *
 * Each option carries its LABEL as text, never colour alone.
 */
import { MOOD_LABELS } from '@/features/journal/journal-component';

interface Props {
  readonly value: number | null;
  readonly onChange: (value: number | null) => void;
  readonly disabled?: boolean;
}

export function MoodSelector({ value, onChange, disabled = false }: Props) {
  return (
    <fieldset data-testid="mood-selector" className="space-y-1" disabled={disabled}>
      <legend className="text-xs font-medium text-ink-muted">How did it feel?</legend>
      <div role="radiogroup" aria-label="Mood" className="flex flex-wrap gap-1">
        {[1, 2, 3, 4, 5].map((rating) => {
          const selected = value === rating;
          return (
            <button
              key={rating}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              data-testid={`mood-selector-option-${rating}`}
              onClick={() => onChange(rating)}
              className={[
                'rounded border px-2 py-1 text-xs',
                selected ? 'border-accent bg-accent/10 font-semibold' : 'border-line',
              ].join(' ')}
            >
              {/* Label, not colour or a bare number. */}
              {MOOD_LABELS[rating]}
            </button>
          );
        })}

        {/* MO-2: clearing is a real state. */}
        <button
          type="button"
          disabled={disabled || value === null}
          data-testid="mood-selector-clear"
          onClick={() => onChange(null)}
          className="rounded border border-line px-2 py-1 text-xs text-ink-muted disabled:opacity-40"
        >
          No mood
        </button>
      </div>
    </fieldset>
  );
}

/** MoodBadge — renders nothing when null, because absence is not a value. */
export function MoodBadge({ mood }: { readonly mood: number | null }) {
  if (mood === null) return null;
  return (
    <span
      data-testid={`mood-badge-${mood}`}
      className="rounded border border-line bg-surface-muted px-1.5 py-0.5 text-[11px]"
    >
      {MOOD_LABELS[mood] ?? mood}
    </span>
  );
}
