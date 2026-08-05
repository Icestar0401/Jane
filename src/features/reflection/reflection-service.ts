/**
 * ReflectionService — S12, S13, S14.
 *
 * The most orchestration-heavy service, and where S14's guarantees are enforced
 * STRUCTURALLY rather than by remembering to check.
 *
 * The generation sequence has twelve steps and SIX exit paths. Exactly one of them
 * writes, and it is the last. Every failure returns before it. That is why "a failed
 * generation leaves any existing reflection completely intact" is true by shape
 * rather than by discipline.
 */
import type { Horizon, Period } from '@/shared/period/period';
import { normalisePeriodStart, resolve } from '@/shared/period/period-component';
import type { AiProviderPort } from '@/shared/ports/ai-provider-port';
import { bedrockAiProvider } from '@/shared/ports/bedrock-ai-provider';
import {
  periodSnapshotReader,
  type PeriodSnapshotReader,
} from '@/shared/readmodel/period-snapshot-reader';
import { notFound, type AppError } from '@/shared/result/app-error';
import { err, ok, type Result } from '@/shared/result/result';
import {
  reflectionRepository,
  type ReflectionRecord,
  type ReflectionRepository,
} from './reflection-repository';
import { ReflectionTranslator, type ReflectionBody } from './reflection-translator';

export class ReflectionService {
  private readonly aiOverride: AiProviderPort | null;

  constructor(
    private readonly repo: ReflectionRepository = reflectionRepository,
    ai: AiProviderPort | null = null,
    private readonly reader: PeriodSnapshotReader = periodSnapshotReader,
    private readonly translator: ReflectionTranslator = new ReflectionTranslator(),
  ) {
    this.aiOverride = ai;
  }

  /**
   * Resolved lazily so that constructing this service — or importing the module
   * singleton — does not require AWS configuration. Only an actual generation does.
   */
  private get ai(): AiProviderPort {
    return this.aiOverride ?? bedrockAiProvider();
  }

  /**
   * Generate a reflection on demand (S12), honouring S13's edit guard and S14's
   * failure guarantees.
   *
   * @param confirmOverwriteEdits set only when the user has explicitly accepted that
   *        their own edits will be discarded.
   */
  async generate(
    horizon: Horizon,
    anchorDate: string,
    confirmOverwriteEdits = false,
  ): Promise<Result<ReflectionRecord, AppError>> {
    // 1. Resolve the period through the single source of period arithmetic.
    const period = resolve(horizon, anchorDate);
    const periodStart = ReflectionService.normalise(horizon, period);

    // 2. Is one already saved?
    const existing = await this.repo.findForPeriod(horizon, periodStart);

    // 3. EXIT — the user's own words are never silently discarded (S13).
    if (existing && existing.isUserEdited && !confirmOverwriteEdits) {
      return err({ kind: 'EditWouldBeLost', reflectionId: existing.id });
    }

    // 4-5. EXIT — nothing to reflect on. Checked BEFORE the AI call, so an empty
    // period costs nothing and no content is invented (S14).
    if (await this.reader.isEmpty(period)) {
      return err({ kind: 'EmptyPeriod', periodLabel: period.label });
    }

    // 6. Read the cross-domain snapshot.
    const snapshot = await this.reader.read(period);

    // 7. Build the prompt.
    const request = this.translator.buildPrompt(snapshot);

    // 8. Generate.
    const generated = await this.ai.generate(request);

    // 9. EXIT — unavailable or timed out. Nothing has been written (S14).
    if (!generated.ok) return generated;

    // 10. Parse into the three required sections.
    const parsed = this.translator.parseResponse(generated.value.text);

    // 11. EXIT — malformed. Nothing partial is ever saved (S14).
    if (!parsed.ok) return parsed;

    // 12. THE ONLY WRITE IN THIS FLOW.
    const saved = await this.repo.save({
      horizon,
      periodStart,
      periodEnd: period.end,
      body: parsed.value,
      modelId: generated.value.modelId,
    });

    return ok(saved);
  }

  /**
   * A goal's period normalisation is defined for week/month/year. A day period is
   * already its own start, so it needs no normalisation.
   */
  private static normalise(horizon: Horizon, period: Period): string {
    return horizon === 'day' ? period.start : normalisePeriodStart(horizon, period.start);
  }

  async getForPeriod(horizon: Horizon, anchorDate: string): Promise<ReflectionRecord | null> {
    const period = resolve(horizon, anchorDate);
    return this.repo.findForPeriod(horizon, ReflectionService.normalise(horizon, period));
  }

  /** S13: an edit is recorded as an edit, which is what the guard later reads. */
  async applyUserEdit(id: string, body: ReflectionBody): Promise<Result<ReflectionRecord, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Reflection', id));
    return ok(await this.repo.applyUserEdit(id, body, new Date()));
  }

  async delete(id: string): Promise<Result<void, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Reflection', id));
    await this.repo.delete(id);
    return ok(undefined);
  }
}

export const reflectionService = new ReflectionService();
