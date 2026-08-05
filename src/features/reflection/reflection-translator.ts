/**
 * ReflectionTranslator — decision Q5:C.
 *
 * Sits between ReflectionService and the generic AiProviderPort. Owns prompt
 * construction and response parsing, so the port stays domain-ignorant and a future
 * provider is a small implementation rather than a rewrite.
 *
 * The parser is what makes S12's three-section requirement structural: a response
 * that will not parse into all three sections produces MalformedAiResponse, and
 * because ReflectionBody requires all three fields, a partial reflection cannot even
 * be constructed — let alone saved.
 */
import {
  REFLECTION_MAX_OUTPUT_TOKENS,
  REFLECTION_TEMPERATURE,
  REFLECTION_TIMEOUT_MS,
} from '@/shared/config/config';
import type { PromptRequest } from '@/shared/ports/ai-provider-port';
import type { PeriodSnapshot } from '@/shared/readmodel/period-snapshot-reader';
import type { AppError } from '@/shared/result/app-error';
import { err, ok, type Result } from '@/shared/result/result';
import { MOOD_LABELS } from '@/features/journal/journal-component';
import { markdownToPlainText } from '@/features/journal/markdown';
import { SECTION_HEADINGS, buildReflectionPrompt } from './prompts/reflection-prompts';

export interface ReflectionBody {
  readonly summary: string;
  readonly patterns: string;
  readonly suggestedAdjustments: string;
}

export class ReflectionTranslator {
  /** Renders a snapshot into a prompt for its horizon. */
  buildPrompt(snapshot: PeriodSnapshot): PromptRequest {
    const prompt = buildReflectionPrompt({
      horizon: snapshot.period.horizon,
      periodLabel: snapshot.period.label,
      tasksSection: ReflectionTranslator.describeTasks(snapshot),
      goalsSection: ReflectionTranslator.describeGoals(snapshot),
      journalSection: ReflectionTranslator.describeJournal(snapshot),
      moodSection: ReflectionTranslator.describeMoods(snapshot),
    });

    return {
      prompt,
      maxOutputTokens: REFLECTION_MAX_OUTPUT_TOKENS,
      temperature: REFLECTION_TEMPERATURE,
      timeoutMs: REFLECTION_TIMEOUT_MS,
    };
  }

  private static describeTasks(snapshot: PeriodSnapshot): string {
    if (snapshot.tasks.length === 0) return 'No tasks were planned in this period.';

    const lines = snapshot.tasks.map((task) => {
      const done = task.completedAt !== null;
      const late =
        done && task.completedAt !== null
          ? ReflectionTranslator.isoOf(task.completedAt) !== task.plannedDate
          : false;
      return `- [${done ? 'done' : 'not done'}] ${task.title} (planned ${task.plannedDate}${
        late ? `, completed ${ReflectionTranslator.isoOf(task.completedAt as Date)}` : ''
      })`;
    });

    const { total, completed } = snapshot.taskStats;
    return `${completed} of ${total} completed.\n${lines.join('\n')}`;
  }

  private static isoOf(date: Date): string {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
      date.getUTCDate(),
    ).padStart(2, '0')}`;
  }

  private static describeGoals(snapshot: PeriodSnapshot): string {
    if (snapshot.goals.length === 0) return 'No goals were set for this period.';
    return snapshot.goals
      .map(
        (goal) =>
          `- [${goal.completedAt !== null ? 'complete' : 'open'}] (${goal.scope}) ${goal.title}`,
      )
      .join('\n');
  }

  private static describeJournal(snapshot: PeriodSnapshot): string {
    if (snapshot.entries.length === 0) return 'Nothing was written in this period.';
    return snapshot.entries
      .map((entry) => {
        const mood =
          entry.moodRating !== null ? ` [mood: ${MOOD_LABELS[entry.moodRating]}]` : ' [no mood]';
        // Markdown is flattened: the model gains nothing from the syntax.
        return `- ${entry.entryDate}${mood}\n  ${markdownToPlainText(entry.bodyMarkdown)}`;
      })
      .join('\n');
  }

  private static describeMoods(snapshot: PeriodSnapshot): string {
    if (snapshot.moods.length === 0) return 'No moods were recorded in this period.';
    return snapshot.moods
      .map((m) => `- ${m.date}: ${MOOD_LABELS[m.rating] ?? m.rating}`)
      .join('\n');
  }

  /**
   * Parses a response into the three required sections.
   *
   * Returns MalformedAiResponse rather than salvaging a partial result. A reflection
   * missing a section would be a damaged record of the user's own life, and S12
   * requires all three.
   */
  parseResponse(raw: string): Result<ReflectionBody, AppError> {
    const text = raw.replace(/\r\n/g, '\n').trim();

    const summary = ReflectionTranslator.section(text, SECTION_HEADINGS.summary);
    const patterns = ReflectionTranslator.section(text, SECTION_HEADINGS.patterns);
    const adjustments = ReflectionTranslator.section(text, SECTION_HEADINGS.suggestedAdjustments);

    const missing: string[] = [];
    if (!summary) missing.push(SECTION_HEADINGS.summary);
    if (!patterns) missing.push(SECTION_HEADINGS.patterns);
    if (!adjustments) missing.push(SECTION_HEADINGS.suggestedAdjustments);

    if (missing.length > 0) {
      return err({
        kind: 'MalformedAiResponse',
        detail: `The response was missing: ${missing.join(', ')}.`,
      });
    }

    return ok({
      summary: summary as string,
      patterns: patterns as string,
      suggestedAdjustments: adjustments as string,
    });
  }

  /**
   * Extracts the text under a heading, up to the next known heading.
   *
   * Tolerates surrounding markdown decoration (`## SUMMARY`, `**SUMMARY**`) because
   * models add it unpredictably and rejecting an otherwise good reflection over a
   * stray hash would be needlessly brittle.
   */
  private static section(text: string, heading: string): string | null {
    const lines = text.split('\n');
    const headings = Object.values(SECTION_HEADINGS);

    /**
     * A line is a heading line when, stripped of markdown decoration and trailing
     * punctuation, it equals one of the known headings. Line-by-line rather than one
     * large regex: the regex version was subtly wrong and hard to reason about, and
     * this is both correct and readable.
     */
    const headingAt = (index: number): string | null => {
      const bare = (lines[index] ?? '')
        .trim()
        .replace(/^[#*\s>]+/, '')
        .replace(/[:*\s]+$/, '')
        .toUpperCase();
      return headings.find((h) => h === bare) ?? null;
    };

    let start = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (headingAt(i) === heading) {
        start = i + 1;
        break;
      }
    }
    if (start === -1) return null;

    let end = lines.length;
    for (let i = start; i < lines.length; i += 1) {
      if (headingAt(i) !== null) {
        end = i;
        break;
      }
    }

    const body = lines.slice(start, end).join('\n').trim();
    return body.length > 0 ? body : null;
  }
}

export const reflectionTranslator = new ReflectionTranslator();
