// OWNER: Wadea (wadea) — the ONLY entry point features use for AI:
//   private ai = inject(AiGateway);
//   const answer = await this.ai.run({ feature: 'event-designer', prompt: '...' });
// STARTING POINT: Wadea adds the real provider (e.g. Gemini), prompts, rate limits and the catalog search.
import { Injectable, InjectionToken, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AiRunsRepository } from '@data/repositories/ai-runs.repository';
import type { AiProvider, AiRequest, AiResponse } from './ai.contract';
import { MockAiProvider } from './mock-ai.provider';

/** Which provider is used. Wadea swaps MockAiProvider for the real one (see app.config.ts). */
export const AI_PROVIDER = new InjectionToken<AiProvider>('AI_PROVIDER', {
  providedIn: 'root',
  factory: () => new MockAiProvider(),
});

@Injectable({ providedIn: 'root' })
export class AiGateway {
  private readonly provider = inject(AI_PROVIDER);
  private readonly runs = inject(AiRunsRepository);

  async run<TData = Record<string, unknown>>(request: AiRequest): Promise<AiResponse<TData>> {
    const response = await this.provider.run<TData>(request);
    this.saveLog(request, response as AiResponse);
    return response;
  }

  /** Keep a history of every AI call. A logging problem must never break a feature. */
  private async saveLog(request: AiRequest, response: AiResponse) {
    try {
      await firstValueFrom(this.runs.create({
        feature: request.feature,
        model: response.model,
        input: { prompt: request.prompt, params: request.params ?? {} },
        output: { text: response.text, data: response.data, suggestedItems: response.suggestedItems },
        tokens: { input: 0, output: 0 },
        latencyMs: 0,
        status: 'success',
      }));
    } catch {
      // ignore
    }
  }
}
