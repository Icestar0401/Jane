/**
 * Reflection prompt templates — NFR-6.2.
 *
 * These live in a dedicated file because they are the thing that will be iterated
 * on most, and accepted risk R-5 records that their quality cannot be asserted by
 * any test. Keeping them separate from both the service and the port means the part
 * that changes constantly is isolated from the parts that should stay stable.
 *
 * Expect to edit this file repeatedly against real data. That is normal and
 * expected, not a sign something is wrong.
 */
import type { Horizon } from '@/shared/period/period';

/**
 * The three required sections (S12, FR-6.3). The parser looks for these exact
 * headings, so changing one means changing the parser too.
 */
export const SECTION_HEADINGS = {
  summary: 'SUMMARY',
  patterns: 'PATTERNS',
  suggestedAdjustments: 'SUGGESTED ADJUSTMENTS',
} as const;

const HORIZON_FRAMING: Readonly<Record<Horizon, string>> = {
  day: 'a single day',
  week: 'one week',
  month: 'one month',
  year: 'one year',
};

const HORIZON_NEXT: Readonly<Record<Horizon, string>> = {
  day: 'tomorrow',
  week: 'next week',
  month: 'next month',
  year: 'next year',
};

export interface PromptInput {
  readonly horizon: Horizon;
  readonly periodLabel: string;
  readonly tasksSection: string;
  readonly goalsSection: string;
  readonly journalSection: string;
  readonly moodSection: string;
}

export function buildReflectionPrompt(input: PromptInput): string {
  return `You are helping someone reflect on ${HORIZON_FRAMING[input.horizon]} of their own life, using their planner and journal.

PERIOD: ${input.periodLabel}

--- WHAT THEY PLANNED AND COMPLETED ---
${input.tasksSection}

--- THEIR GOALS FOR THIS PERIOD ---
${input.goalsSection}

--- WHAT THEY WROTE ---
${input.journalSection}

--- HOW THEY RATED EACH DAY ---
${input.moodSection}

Write a reflection with exactly three sections, using these headings on their own lines:

${SECTION_HEADINGS.summary}
What actually happened in this period. Be specific and factual, drawing on what is above. Do not pad.

${SECTION_HEADINGS.patterns}
What connections do you notice between what they did and how they felt? This is the most valuable part. Look for relationships between workload, completion, and mood. If the mood data and the task data point somewhere interesting, say so plainly. If you genuinely cannot see a pattern in this period, say that instead of inventing one.

${SECTION_HEADINGS.suggestedAdjustments}
One to three concrete things worth trying ${HORIZON_NEXT[input.horizon]}, grounded in what is above rather than generic advice.

Rules:
- Write directly to them as "you".
- Do not be relentlessly upbeat. If the period was hard, say so.
- Never invent events, tasks, or feelings that are not in the data above.
- If there is very little data, keep the reflection short rather than padding it.
- Use the three headings exactly as written, each on its own line.`;
}
