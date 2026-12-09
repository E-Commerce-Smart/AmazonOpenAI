// OWNER: Wadea (wadea) — the fake AI. Every AI page can be built and shown to the team before a real model exists.
// It answers with the demo answer the feature gave (AiPrompt.mockAnswer) and suggests REAL items from the catalog.
import { Injectable, inject } from '@angular/core';
import type { AiProvider, AiRequest, AiResponse } from './ai.contract';
import { CatalogSearch } from './catalog-search.service';

@Injectable({ providedIn: 'root' })
export class MockAiProvider implements AiProvider {
  readonly name = 'mock';
  private readonly catalog = inject(CatalogSearch);

  async run<TData = Record<string, unknown>>(request: AiRequest): Promise<AiResponse<TData>> {
    await new Promise((resolve) => setTimeout(resolve, 400)); // feel like a real call

    const hits = await this.catalog.search(request.prompt ?? '', ['product', 'service', 'venue', 'catering'], 1);
    return {
      text: `Demo answer (no real AI is connected yet) for "${request.feature}".`,
      data: (request.mockData ?? { mock: true, params: request.params ?? {} }) as TData,
      suggestedItems: hits.map((hit) => ({ type: hit.type, id: hit.id, reason: `Demo suggestion: ${hit.name}` })),
      model: 'mock',
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  }
}
