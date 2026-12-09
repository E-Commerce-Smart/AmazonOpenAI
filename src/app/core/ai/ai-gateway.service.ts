// OWNER: Wadea (wadea) — the ONLY entry point features use for AI. Read HOW-TO-BUILD-AN-AI-FEATURE.md first.
//
//   private readonly ai = inject(AiGateway);
//   const result = await this.ai.runJson(myPrompt, formValues);   // validated JSON, real catalog ids only
//
// Every call goes through the same steps: size check → rate limit → provider (with timeout) → drop unknown
// catalog ids → log in `aiRuns`. A page only has to show error.message when something fails.
import { Injectable, InjectionToken, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { environment } from '@env/environment';
import { AiRunsRepository } from '@data/repositories/ai-runs.repository';
import { AI_LIMITS, AiError } from './ai-errors';
import { extractJson } from './ai-json';
import type { AiPrompt, AiProvider, AiRequest, AiResponse, AiSuggestedItem } from './ai.contract';
import { CatalogSearch } from './catalog-search.service';
import { MockAiProvider } from './mock-ai.provider';
import { IMAGE_FEATURE } from './nvidia-image';
import { NvidiaAiProvider } from './nvidia-ai.provider';
import { RateLimiter } from './rate-limiter';

/** Which provider is used: set `aiProvider` in environment.ts ('nvidia' = real model, 'mock' = demo answers). */
export const AI_PROVIDER = new InjectionToken<AiProvider>('AI_PROVIDER', {
  providedIn: 'root',
  factory: () => (environment.aiProvider === 'nvidia' ? inject(NvidiaAiProvider) : inject(MockAiProvider)),
});

export interface AiJsonResult<TOutput> {
  data: TOutput;
  suggestedItems: AiSuggestedItem[];
  text?: string;
}

/** Rejects with a timeout error when the promise takes longer than the given time. */
function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new AiError('timeout')), milliseconds);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** How long a feature may wait for its answer: pictures take longer than text. */
export function timeoutFor(feature: string): number {
  return feature === IMAGE_FEATURE ? AI_LIMITS.imageTimeoutMs : AI_LIMITS.timeoutMs;
}

/** A generated picture is a very long text. The history keeps a short note instead, so the database stays small. */
const MAX_LOGGED_TEXT_LENGTH = 2000;

export function shortenForLog(data: Record<string, unknown>): Record<string, unknown> {
  const shortened: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    shortened[key] = typeof value === 'string' && value.length > MAX_LOGGED_TEXT_LENGTH ? `[long text left out: ${value.length} characters]` : value;
  }
  return shortened;
}

@Injectable({ providedIn: 'root' })
export class AiGateway {
  private readonly provider = inject(AI_PROVIDER);
  private readonly runs = inject(AiRunsRepository);
  private readonly catalog = inject(CatalogSearch);
  private readonly auth = inject(AuthService);
  private readonly rateLimiter = new RateLimiter(AI_LIMITS.callsPerMinute, 60_000);

  /** One AI call. Throws an AiError with a friendly message (error.message) when something goes wrong. */
  async run<TData = Record<string, unknown>>(request: AiRequest): Promise<AiResponse<TData>> {
    const userId = this.auth.profile()?.id;
    const startedAt = Date.now();
    try {
      this.checkRequest(request, userId ?? 'anonymous');
      const answer = await withTimeout(this.provider.run<TData>(request), timeoutFor(request.feature));
      const suggestedItems = await this.catalog.keepRealItems(answer.suggestedItems ?? []);
      const response: AiResponse<TData> = { ...answer, suggestedItems };
      void this.saveLog(request, userId, startedAt, 'success', response as AiResponse);
      return response;
    } catch (error) {
      const aiError = error instanceof AiError ? error : new AiError('failed');
      const blocked = aiError.code === 'rate-limited' || aiError.code === 'too-long';
      void this.saveLog(request, userId, startedAt, blocked ? 'blocked' : 'error', undefined, aiError.code);
      throw aiError;
    }
  }

  /**
   * One AI call that must answer with JSON in the shape of the feature's prompt.
   * If the answer cannot be read it asks once more, then fails with the friendly 'bad-answer' error.
   */
  async runJson<TInput, TOutput>(
    prompt: AiPrompt<TInput, TOutput>,
    input: TInput,
    images?: Array<File | string>,
  ): Promise<AiJsonResult<TOutput>> {
    const request: AiRequest = {
      feature: prompt.feature,
      system: prompt.system,
      prompt: prompt.buildPrompt(input),
      images,
      params: input as Record<string, unknown>,
      mockData: prompt.mockAnswer?.(input),
    };

    for (let attempt = 1; attempt <= 2; attempt++) {
      const response = await this.run(request);
      try {
        const raw = Object.keys(response.data ?? {}).length > 0 ? response.data : extractJson(response.text);
        return { data: prompt.parse(raw), suggestedItems: response.suggestedItems, text: response.text };
      } catch {
        request.prompt = `${request.prompt}\n\nYour last answer could not be read. Answer again with ONLY the JSON object.`;
      }
    }
    throw new AiError('bad-answer');
  }

  private checkRequest(request: AiRequest, userKey: string): void {
    const promptSize = (request.prompt?.length ?? 0) + (request.system?.length ?? 0);
    if (promptSize > AI_LIMITS.maxPromptCharacters) throw new AiError('too-long');
    if (!this.rateLimiter.tryTake(userKey)) throw new AiError('rate-limited');
  }

  /** Keeps a history of every AI call. A logging problem must never break a feature. */
  private async saveLog(
    request: AiRequest,
    userId: string | undefined,
    startedAt: number,
    status: 'success' | 'error' | 'blocked',
    response?: AiResponse,
    errorCode?: string,
  ): Promise<void> {
    try {
      await firstValueFrom(
        this.runs.create({
          userId,
          feature: request.feature,
          model: response?.model ?? this.provider.name,
          input: { prompt: request.prompt, params: request.params ?? {} },
          output: {
            text: response?.text,
            data: shortenForLog((response?.data ?? {}) as Record<string, unknown>),
            suggestedItems: (response?.suggestedItems ?? []).map(({ type, id, reason }) => ({ type, id, reason })),
          },
          tokens: { input: response?.usage?.inputTokens ?? 0, output: response?.usage?.outputTokens ?? 0 },
          latencyMs: Date.now() - startedAt,
          status,
          error: errorCode,
        }),
      );
    } catch {
      // ignore: the log is only for history
    }
  }
}
