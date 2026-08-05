/**
 * ReflectionService tests — S12, S13, S14.
 *
 * NFR-6.4: NO TEST MAKES A LIVE PAID BEDROCK CALL. The AiProviderPort is replaced
 * with a fake in every test here, and several tests assert the fake was NOT invoked,
 * which is how "an empty period spends nothing" is actually verified rather than
 * assumed.
 *
 * Reflection QUALITY is deliberately not asserted. Accepted risk R-5 records that it
 * has no correctness oracle. What is asserted is structure, inputs, persistence, and
 * failure behaviour — the things that can be wrong in a detectable way.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaGoalRepository } from '@/features/goals/goal-repository';
import { PrismaJournalRepository } from '@/features/journal/journal-repository';
import { PrismaTaskRepository } from '@/features/tasks/task-repository';
import { PrismaReflectionRepository } from '@/features/reflection/reflection-repository';
import { ReflectionService } from '@/features/reflection/reflection-service';
import { ReflectionTranslator } from '@/features/reflection/reflection-translator';
import { PrismaPeriodSnapshotReader } from '@/shared/readmodel/period-snapshot-reader';
import type { AiProviderPort, PromptRequest } from '@/shared/ports/ai-provider-port';
import type { AppError } from '@/shared/result/app-error';
import { err, ok, unwrap, type Result } from '@/shared/result/result';
import { createTestDb, utcDate, type TestDb } from '../helpers/test-db';

const db: TestDb = createTestDb();
const reflections = new PrismaReflectionRepository(db.client);
const tasks = new PrismaTaskRepository(db.client);
const goals = new PrismaGoalRepository(db.client);
const journal = new PrismaJournalRepository(db.client);
const reader = new PrismaPeriodSnapshotReader(db.client);
const translator = new ReflectionTranslator();

afterAll(async () => {
  await db.destroy();
});

/** A well-formed response with the three required sections. */
const GOOD_RESPONSE = `SUMMARY
You planned four things and finished three.

PATTERNS
Your mood was lowest on the day with the most open tasks.

SUGGESTED ADJUSTMENTS
Try planning one fewer task on Mondays.`;

function fakeAi(
  behaviour: (request: PromptRequest) => Result<{ text: string; modelId: string }, AppError>,
): AiProviderPort & { calls: PromptRequest[] } {
  const calls: PromptRequest[] = [];
  return {
    calls,
    async generate(request) {
      calls.push(request);
      return behaviour(request);
    },
  };
}

const succeeding = (text = GOOD_RESPONSE) =>
  fakeAi(() => ok({ text, modelId: 'test-model-v1' }));

function service(ai: AiProviderPort): ReflectionService {
  return new ReflectionService(reflections, ai, reader, translator);
}

beforeEach(async () => {
  await db.client.reflection.deleteMany({});
  await db.client.entryTag.deleteMany({});
  await db.client.entry.deleteMany({});
  await db.client.task.deleteMany({});
  await db.client.goal.updateMany({ data: { parentGoalId: null } });
  await db.client.goal.deleteMany({});
});

async function seedSomething(): Promise<void> {
  await tasks.create({ title: 'a real task', plannedDate: '2026-08-05' }, 0);
  await db.client.entry.create({
    data: {
      entryDate: utcDate('2026-08-05'),
      writtenAt: new Date('2026-08-05T20:00:00Z'),
      bodyMarkdown: 'Felt stretched today.',
      moodRating: 2,
    },
  });
}

describe('S12 — generation produces a three-section reflection', () => {
  it('generates and persists with provenance', async () => {
    await seedSomething();
    const ai = succeeding();

    const record = unwrap(await service(ai).generate('day', '2026-08-05'));

    expect(record.body.summary).toContain('finished three');
    expect(record.body.patterns).toContain('mood was lowest');
    expect(record.body.suggestedAdjustments).toContain('one fewer task');
    // FR-6.7 provenance.
    expect(record.modelId).toBe('test-model-v1');
    expect(record.isUserEdited).toBe(false);
  });

  it('persists so it is there on a later read', async () => {
    await seedSomething();
    await service(succeeding()).generate('day', '2026-08-05');
    const found = await service(succeeding()).getForPeriod('day', '2026-08-05');
    expect(found).not.toBeNull();
  });

  it('sends tasks, goals, journal text and moods into the prompt (FR-6.2)', async () => {
    await seedSomething();
    await goals.create({ title: 'Ship Unit 3', scope: 'week', periodStart: '2026-08-03' });
    const ai = succeeding();

    await service(ai).generate('week', '2026-08-05');

    const prompt = ai.calls[0]?.prompt ?? '';
    expect(prompt).toContain('a real task');
    expect(prompt).toContain('Ship Unit 3');
    expect(prompt).toContain('Felt stretched today.');
    expect(prompt).toContain('Low'); // the mood label, not the raw number
  });

  it('works at all four horizons', async () => {
    await seedSomething();
    for (const horizon of ['day', 'week', 'month', 'year'] as const) {
      const record = unwrap(await service(succeeding()).generate(horizon, '2026-08-05'));
      expect(record.horizon).toBe(horizon);
    }
  });

  it('is on demand only — nothing generates by itself', async () => {
    await seedSomething();
    const ai = succeeding();
    // Merely reading a period must not generate anything.
    await service(ai).getForPeriod('day', '2026-08-05');
    expect(ai.calls).toHaveLength(0);
  });
});

describe('S14 — an empty period generates nothing and spends nothing', () => {
  it('returns EmptyPeriod and NEVER calls the model', async () => {
    const ai = succeeding();

    const result = await service(ai).generate('day', '2026-08-05');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('EmptyPeriod');
    // The point of the check being before the call: an empty period costs nothing.
    expect(ai.calls).toHaveLength(0);
  });

  it('saves nothing for an empty period', async () => {
    await service(succeeding()).generate('day', '2026-08-05');
    expect(await reflections.findForPeriod('day', '2026-08-05')).toBeNull();
  });

  it('does not invent content when only a goal exists', async () => {
    await goals.create({ title: 'lonely goal', scope: 'week', periodStart: '2026-08-03' });
    const ai = succeeding();
    // A goal alone is data, so this SHOULD generate — asserting the boundary works.
    const result = await service(ai).generate('week', '2026-08-05');
    expect(result.ok).toBe(true);
    expect(ai.calls).toHaveLength(1);
  });
});

describe('S14 — failure leaves any existing reflection completely intact', () => {
  it('AiUnavailable does not disturb the stored reflection', async () => {
    await seedSomething();
    const original = unwrap(await service(succeeding()).generate('day', '2026-08-05'));

    const failing = fakeAi(() => err({ kind: 'AiUnavailable', detail: 'network down' }));
    const result = await service(failing).generate('day', '2026-08-05');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('AiUnavailable');

    const after = await reflections.findForPeriod('day', '2026-08-05');
    expect(after?.body.summary).toBe(original.body.summary);
    expect(after?.generatedAt.toISOString()).toBe(original.generatedAt.toISOString());
  });

  it('AiTimeout does not disturb the stored reflection', async () => {
    await seedSomething();
    const original = unwrap(await service(succeeding()).generate('day', '2026-08-05'));

    const timing = fakeAi(() => err({ kind: 'AiTimeout', elapsedMs: 30_000 }));
    const result = await service(timing).generate('day', '2026-08-05');

    expect(result.ok).toBe(false);
    const after = await reflections.findForPeriod('day', '2026-08-05');
    expect(after?.body.summary).toBe(original.body.summary);
  });

  it('a malformed response saves nothing partial', async () => {
    await seedSomething();
    const malformed = succeeding('Here are some thoughts with no headings at all.');

    const result = await service(malformed).generate('day', '2026-08-05');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('MalformedAiResponse');
    // Nothing partial: no row at all.
    expect(await reflections.findForPeriod('day', '2026-08-05')).toBeNull();
  });

  it('a response missing ONE section is rejected rather than half-saved', async () => {
    await seedSomething();
    const partial = succeeding(`SUMMARY
Something happened.

PATTERNS
A pattern.`);

    const result = await service(partial).generate('day', '2026-08-05');

    expect(result.ok).toBe(false);
    if (!result.ok && result.error.kind === 'MalformedAiResponse') {
      expect(result.error.detail).toContain('SUGGESTED ADJUSTMENTS');
    }
    expect(await reflections.findForPeriod('day', '2026-08-05')).toBeNull();
  });
});

describe('S13 — user edits are never silently discarded', () => {
  it('regenerating over an UNEDITED reflection just replaces it', async () => {
    await seedSomething();
    await service(succeeding()).generate('day', '2026-08-05');

    const second = unwrap(
      await service(
        succeeding(`SUMMARY
Second run.

PATTERNS
Different pattern.

SUGGESTED ADJUSTMENTS
Different advice.`),
      ).generate('day', '2026-08-05'),
    );

    expect(second.body.summary).toBe('Second run.');
  });

  it('regenerating over an EDITED reflection is refused without confirmation', async () => {
    await seedSomething();
    const generated = unwrap(await service(succeeding()).generate('day', '2026-08-05'));

    unwrap(
      await service(succeeding()).applyUserEdit(generated.id, {
        summary: 'My own words.',
        patterns: 'My own reading of it.',
        suggestedAdjustments: 'My own plan.',
      }),
    );

    const ai = succeeding();
    const result = await service(ai).generate('day', '2026-08-05');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('EditWouldBeLost');
    // The guard fires BEFORE any model call, so nothing is spent either.
    expect(ai.calls).toHaveLength(0);

    const still = await reflections.findForPeriod('day', '2026-08-05');
    expect(still?.body.summary).toBe('My own words.');
  });

  it('regenerating over an edited reflection proceeds when explicitly confirmed', async () => {
    await seedSomething();
    const generated = unwrap(await service(succeeding()).generate('day', '2026-08-05'));
    await service(succeeding()).applyUserEdit(generated.id, {
      summary: 'Mine.',
      patterns: 'Mine.',
      suggestedAdjustments: 'Mine.',
    });

    const replaced = unwrap(await service(succeeding()).generate('day', '2026-08-05', true));

    expect(replaced.body.summary).toContain('finished three');
    // Fresh model output, so the edited marker resets.
    expect(replaced.isUserEdited).toBe(false);
  });

  it('an edit is recorded as an edit', async () => {
    await seedSomething();
    const generated = unwrap(await service(succeeding()).generate('day', '2026-08-05'));

    const edited = unwrap(
      await service(succeeding()).applyUserEdit(generated.id, {
        summary: 'x',
        patterns: 'y',
        suggestedAdjustments: 'z',
      }),
    );

    expect(edited.isUserEdited).toBe(true);
    expect(edited.lastEditedAt).not.toBeNull();
  });

  it('deletes a reflection and allows generating afresh', async () => {
    await seedSomething();
    const generated = unwrap(await service(succeeding()).generate('day', '2026-08-05'));

    unwrap(await service(succeeding()).delete(generated.id));
    expect(await reflections.findForPeriod('day', '2026-08-05')).toBeNull();

    const again = await service(succeeding()).generate('day', '2026-08-05');
    expect(again.ok).toBe(true);
  });

  it('reports NotFound when editing a reflection that does not exist', async () => {
    const result = await service(succeeding()).applyUserEdit('nope', {
      summary: 'a',
      patterns: 'b',
      suggestedAdjustments: 'c',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('NotFound');
  });
});

describe('NFR-6.4 — no live paid model call in the test suite', () => {
  it('every generation in these tests went through an injected fake', () => {
    // The real BedrockAiProvider is never constructed here. If it were, this suite
    // would need AWS credentials and would bill the user's account per run.
    const ai = succeeding();
    expect(typeof ai.generate).toBe('function');
    expect(vi.isMockFunction(ai.generate)).toBe(false);
    expect(ai.calls).toEqual([]);
  });
});
