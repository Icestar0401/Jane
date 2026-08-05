import { describe, expect, it } from 'vitest';
import { ReflectionTranslator } from '@/features/reflection/reflection-translator';

const translator = new ReflectionTranslator();

const wellFormed = `SUMMARY
You did four things.

PATTERNS
Mood tracked workload.

SUGGESTED ADJUSTMENTS
Plan less on Mondays.`;

describe('ReflectionTranslator — parsing enforces the three sections (S12)', () => {
  it('parses a well-formed response', () => {
    const result = translator.parseResponse(wellFormed);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.summary).toBe('You did four things.');
      expect(result.value.patterns).toBe('Mood tracked workload.');
      expect(result.value.suggestedAdjustments).toBe('Plan less on Mondays.');
    }
  });

  it('tolerates markdown decoration around the headings', () => {
    // Models add hashes and asterisks unpredictably. Rejecting an otherwise good
    // reflection over a stray '##' would be needlessly brittle.
    const result = translator.parseResponse(`## SUMMARY
A day.

**PATTERNS**
Some pattern.

### SUGGESTED ADJUSTMENTS:
Some advice.`);
    expect(result.ok).toBe(true);
  });

  it('tolerates carriage returns', () => {
    expect(translator.parseResponse(wellFormed.replace(/\n/g, '\r\n')).ok).toBe(true);
  });

  it('rejects a response with no headings at all', () => {
    const result = translator.parseResponse('Just some free-form thoughts.');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('MalformedAiResponse');
  });

  it('names which sections were missing', () => {
    const result = translator.parseResponse(`SUMMARY
Only this one.`);
    expect(result.ok).toBe(false);
    if (!result.ok && result.error.kind === 'MalformedAiResponse') {
      expect(result.error.detail).toContain('PATTERNS');
      expect(result.error.detail).toContain('SUGGESTED ADJUSTMENTS');
    }
  });

  it('rejects a heading with an empty body rather than storing a blank section', () => {
    const result = translator.parseResponse(`SUMMARY
Something.

PATTERNS

SUGGESTED ADJUSTMENTS
Advice.`);
    expect(result.ok).toBe(false);
  });

  it('rejects an empty response', () => {
    expect(translator.parseResponse('').ok).toBe(false);
  });

  it('keeps multi-paragraph section bodies intact', () => {
    const result = translator.parseResponse(`SUMMARY
First paragraph.

Second paragraph.

PATTERNS
A pattern.

SUGGESTED ADJUSTMENTS
Advice.`);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.summary).toContain('First paragraph.');
      expect(result.value.summary).toContain('Second paragraph.');
    }
  });
});

describe('ReflectionTranslator — prompt construction', () => {
  const snapshot = {
    period: { horizon: 'week' as const, start: '2026-08-03', end: '2026-08-09', label: 'Week of 3 August 2026' },
    tasks: [
      {
        id: 't1',
        title: 'write the thing',
        notes: null,
        plannedDate: '2026-08-03',
        completedAt: new Date('2026-08-06T10:00:00Z'),
        position: 0,
        goalId: null,
      },
      {
        id: 't2',
        title: 'unfinished thing',
        notes: null,
        plannedDate: '2026-08-04',
        completedAt: null,
        position: 0,
        goalId: null,
      },
    ],
    goals: [
      {
        id: 'g1',
        title: 'Ship it',
        description: null,
        scope: 'week' as const,
        periodStart: '2026-08-03',
        parentGoalId: null,
        completedAt: null,
      },
    ],
    entries: [
      {
        id: 'e1',
        entryDate: '2026-08-04',
        writtenAt: new Date('2026-08-04T21:00:00Z'),
        bodyMarkdown: '# Heading\n\nFelt **stretched** today.',
        moodRating: 2,
      },
    ],
    moods: [{ date: '2026-08-04', rating: 2 }],
    taskStats: { total: 2, completed: 1 },
  };

  it('includes tasks with their completion state', () => {
    const request = translator.buildPrompt(snapshot);
    expect(request.prompt).toContain('write the thing');
    expect(request.prompt).toContain('[done]');
    expect(request.prompt).toContain('[not done]');
    expect(request.prompt).toContain('1 of 2 completed');
  });

  it('surfaces the plan-versus-actual gap the dual-date model captures (Q1:C)', () => {
    const request = translator.buildPrompt(snapshot);
    // Planned on the 3rd, completed on the 6th — exactly the gap Q1:C exists for.
    expect(request.prompt).toContain('planned 2026-08-03, completed 2026-08-06');
  });

  it('includes goals and journal text', () => {
    const request = translator.buildPrompt(snapshot);
    expect(request.prompt).toContain('Ship it');
    expect(request.prompt).toContain('Felt stretched today.');
  });

  it('flattens markdown, since the model gains nothing from the syntax', () => {
    const request = translator.buildPrompt(snapshot);
    expect(request.prompt).not.toContain('**stretched**');
    expect(request.prompt).not.toContain('# Heading');
  });

  it('uses mood LABELS rather than bare numbers', () => {
    const request = translator.buildPrompt(snapshot);
    expect(request.prompt).toContain('Low');
  });

  it('asks explicitly for the mood-versus-workload relationship (FR-6.4)', () => {
    const request = translator.buildPrompt(snapshot);
    expect(request.prompt.toLowerCase()).toContain('mood');
    expect(request.prompt.toLowerCase()).toContain('workload');
  });

  it('instructs the model not to invent content', () => {
    const request = translator.buildPrompt(snapshot);
    expect(request.prompt).toContain('Never invent');
  });

  it('carries a bounded timeout and token budget', () => {
    const request = translator.buildPrompt(snapshot);
    expect(request.timeoutMs).toBeGreaterThan(0);
    expect(request.maxOutputTokens).toBeGreaterThan(0);
  });

  it('describes empty sections honestly rather than omitting them', () => {
    const empty = {
      ...snapshot,
      tasks: [],
      goals: [],
      entries: [],
      moods: [],
      taskStats: { total: 0, completed: 0 },
    };
    const request = translator.buildPrompt(empty);
    expect(request.prompt).toContain('No tasks were planned');
    expect(request.prompt).toContain('Nothing was written');
  });
});
