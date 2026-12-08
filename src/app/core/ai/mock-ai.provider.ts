// OWNER: Wadea (wadea) — deterministic fake provider so every AI page can be built before the real provider exists.
import type { AiProvider, AiRequest, AiResponse } from './ai.contract';

export class MockAiProvider implements AiProvider {
  readonly name = 'mock';

  async run<TData = Record<string, unknown>>(req: AiRequest): Promise<AiResponse<TData>> {
    await new Promise((r) => setTimeout(r, 400)); // feel like a real call
    return {
      text: `[mock:${req.feature}] ${req.prompt ?? 'no prompt'}`,
      data: { mock: true, params: req.params ?? {} } as unknown as TData,
      suggestedItems: [{ type: 'product', id: '1', reason: 'Mock suggestion (replace with real catalog search).', quantity: 10, mode: 'rent' }],
      model: 'mock',
    };
  }
}
