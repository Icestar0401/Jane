/**
 * Amazon Bedrock implementation of AiProviderPort (Q12:A, CQ4:A).
 *
 * The only place in the codebase that knows Bedrock exists. No AWS type escapes
 * this file.
 *
 * Timeout is enforced here because it is a transport concern. A provider that hangs
 * must produce a clean `AiTimeout` rather than leaving the caller waiting, since S14
 * requires a failed generation leave existing data untouched — which only works if
 * the failure actually arrives.
 */
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ConverseCommandOutput,
} from '@aws-sdk/client-bedrock-runtime';
import { bedrockModelId, awsRegion } from '@/shared/config/config';
import type { AppError } from '@/shared/result/app-error';
import { err, ok, type Result } from '@/shared/result/result';
import type { AiProviderPort, GenerationOutcome, PromptRequest } from './ai-provider-port';

export class BedrockAiProvider implements AiProviderPort {
  private client: BedrockRuntimeClient | null = null;

  /**
   * Model id and region are resolved LAZILY, on first generation.
   *
   * Resolving them in the constructor made BEDROCK_MODEL_ID required merely to
   * import anything that touched this class — including tests that inject a fake
   * provider and never call Bedrock at all. Configuration should be required at the
   * point it is used, not at the point a module is loaded.
   */
  constructor(
    private readonly modelIdOverride?: string,
    private readonly regionOverride?: string,
  ) {}

  private get modelId(): string {
    return this.modelIdOverride ?? bedrockModelId();
  }

  private getClient(): BedrockRuntimeClient {
    this.client ??= new BedrockRuntimeClient({
      region: this.regionOverride ?? awsRegion(),
    });
    return this.client;
  }

  async generate(request: PromptRequest): Promise<Result<GenerationOutcome, AppError>> {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs);

    try {
      const command = new ConverseCommand({
        modelId: this.modelId,
        messages: [{ role: 'user', content: [{ text: request.prompt }] }],
        inferenceConfig: {
          maxTokens: request.maxOutputTokens,
          temperature: request.temperature,
        },
      });

      const response: ConverseCommandOutput = await this.getClient().send(command, {
        abortSignal: controller.signal,
      });

      const text = (response.output?.message?.content ?? [])
        .map((block) => ('text' in block ? block.text : ''))
        .join('')
        .trim();

      if (text === '') {
        return err({
          kind: 'AiUnavailable',
          detail: 'The model returned no text.',
        });
      }

      return ok({ text, modelId: this.modelId });
    } catch (error) {
      const elapsedMs = Date.now() - startedAt;

      if (controller.signal.aborted) {
        return err({ kind: 'AiTimeout', elapsedMs });
      }

      return err({
        kind: 'AiUnavailable',
        detail: error instanceof Error ? error.message : 'Unknown Bedrock failure.',
      });
    } finally {
      clearTimeout(timer);
    }
  }
}

let cached: AiProviderPort | null = null;

export function bedrockAiProvider(): AiProviderPort {
  cached ??= new BedrockAiProvider();
  return cached;
}
