/**
 * AiProviderPort — mandated by NFR-2.3, shaped by decision Q5:C.
 *
 * GENERIC BY DESIGN. No reflection, period, or mood concept appears here, and no
 * Bedrock or AWS SDK type crosses this boundary. Prompt construction and response
 * parsing live in ReflectionTranslator above it.
 *
 * That split exists because NFR-6.2 requires prompt templates live in dedicated
 * version-controlled files: something has to own loading, filling, and parsing them,
 * and putting that inside the port would mean any future provider reimplements it.
 *
 * The port owns TRANSPORT concerns only: the call, the timeout, and mapping provider
 * errors into the AiError union. Retry policy and token budgeting are deliberately
 * not here.
 */
import type { AppError } from '@/shared/result/app-error';
import type { Result } from '@/shared/result/result';

export interface PromptRequest {
  readonly prompt: string;
  readonly maxOutputTokens: number;
  readonly temperature: number;
  readonly timeoutMs: number;
}

export interface GenerationOutcome {
  readonly text: string;
  /** Recorded for provenance (FR-6.7). */
  readonly modelId: string;
}

export interface AiProviderPort {
  generate(request: PromptRequest): Promise<Result<GenerationOutcome, AppError>>;
}
