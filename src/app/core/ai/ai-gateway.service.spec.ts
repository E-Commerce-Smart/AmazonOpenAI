import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { AiRunsRepository } from '@data/repositories/ai-runs.repository';
import { AI_LIMITS, AiError } from './ai-errors';
import { AI_PROVIDER, AiGateway } from './ai-gateway.service';
import type { AiPrompt, AiProvider, AiRequest, AiResponse } from './ai.contract';
import { CatalogSearch } from './catalog-search.service';

interface Plan { parts: string[] }

const planPrompt: AiPrompt<{ topic: string }, Plan> = {
  feature: 'test-feature',
  system: 'Answer with JSON.',
  buildPrompt: (input) => `Plan ${input.topic}`,
  parse(raw) {
    const parts = (raw as Plan)?.parts;
    if (!Array.isArray(parts)) throw new Error('parts is missing');
    return { parts };
  },
};

function answer(data: Record<string, unknown>, items: AiResponse['suggestedItems'] = []): AiResponse {
  return { text: '', data, suggestedItems: items, model: 'fake', usage: { inputTokens: 5, outputTokens: 7 } };
}

describe('AiGateway', () => {
  let nextAnswers: Array<AiResponse | Error>;
  let received: AiRequest[];
  const createLog = vi.fn();

  beforeEach(() => {
    nextAnswers = [];
    received = [];
    createLog.mockReset();
    createLog.mockReturnValue(of({}));

    const fakeProvider: AiProvider = {
      name: 'fake',
      async run(request: AiRequest) {
        received.push({ ...request });
        const next = nextAnswers.shift() ?? answer({});
        if (next instanceof Error) throw next;
        return next as AiResponse<never>;
      },
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AI_PROVIDER, useValue: fakeProvider },
        { provide: AiRunsRepository, useValue: { create: createLog } },
        { provide: CatalogSearch, useValue: { keepRealItems: async (items: AiResponse['suggestedItems']) => items.filter((item) => item.id !== 'invented') } },
        { provide: AuthService, useValue: { profile: () => ({ id: 'user-1' }) } },
      ],
    });
  });

  it('removes suggested items that are not in the catalog', async () => {
    nextAnswers.push(answer({}, [
      { type: 'product', id: '1', reason: 'real' },
      { type: 'product', id: 'invented', reason: 'made up by the model' },
    ]));
    const response = await TestBed.inject(AiGateway).run({ feature: 'test-feature', prompt: 'hello' });
    expect(response.suggestedItems.map((item) => item.id)).toEqual(['1']);
  });

  it('saves every call in aiRuns with user, tokens and status', async () => {
    nextAnswers.push(answer({ parts: ['a'] }));
    await TestBed.inject(AiGateway).run({ feature: 'test-feature', prompt: 'hello' });
    const saved = createLog.mock.calls[0][0];
    expect(saved).toMatchObject({ userId: 'user-1', feature: 'test-feature', status: 'success', model: 'fake', tokens: { input: 5, output: 7 } });
  });

  it('blocks a prompt that is too long and logs it as blocked', async () => {
    const tooLong = 'x'.repeat(AI_LIMITS.maxPromptCharacters + 1);
    await expect(TestBed.inject(AiGateway).run({ feature: 'test-feature', prompt: tooLong })).rejects.toMatchObject({ code: 'too-long' });
    expect(received.length).toBe(0);
    expect(createLog.mock.calls[0][0]).toMatchObject({ status: 'blocked', error: 'too-long' });
  });

  it('stops a user who asks too often', async () => {
    const gateway = TestBed.inject(AiGateway);
    for (let call = 0; call < AI_LIMITS.callsPerMinute; call++) await gateway.run({ feature: 'test-feature', prompt: 'hi' });
    await expect(gateway.run({ feature: 'test-feature', prompt: 'hi' })).rejects.toMatchObject({ code: 'rate-limited' });
  });

  it('turns a provider crash into the friendly "failed" error', async () => {
    nextAnswers.push(new Error('secret technical detail'));
    const error = await TestBed.inject(AiGateway).run({ feature: 'test-feature', prompt: 'hi' }).catch((e) => e);
    expect(error).toBeInstanceOf(AiError);
    expect(error.code).toBe('failed');
    expect(error.message).not.toContain('secret');
  });

  describe('runJson', () => {
    it('returns the checked data and sends the feature system text', async () => {
      nextAnswers.push(answer({ parts: ['venue', 'food'] }));
      const result = await TestBed.inject(AiGateway).runJson(planPrompt, { topic: 'a party' });
      expect(result.data).toEqual({ parts: ['venue', 'food'] });
      expect(received[0].system).toBe('Answer with JSON.');
      expect(received[0].prompt).toBe('Plan a party');
    });

    it('asks once more when the first answer cannot be read', async () => {
      nextAnswers.push(answer({ wrong: true }), answer({ parts: ['ok'] }));
      const result = await TestBed.inject(AiGateway).runJson(planPrompt, { topic: 'a party' });
      expect(result.data).toEqual({ parts: ['ok'] });
      expect(received.length).toBe(2);
      expect(received[1].prompt).toContain('ONLY the JSON object');
    });

    it('fails with "bad-answer" when the second answer is also wrong', async () => {
      nextAnswers.push(answer({ wrong: true }), answer({ wrong: true }));
      await expect(TestBed.inject(AiGateway).runJson(planPrompt, { topic: 'x' })).rejects.toMatchObject({ code: 'bad-answer' });
    });

    it('reads JSON from the text when the provider gave no structured data', async () => {
      nextAnswers.push({ text: 'Sure!\n```json\n{"parts":["from text"]}\n```', data: {}, suggestedItems: [], model: 'fake' });
      const result = await TestBed.inject(AiGateway).runJson(planPrompt, { topic: 'x' });
      expect(result.data.parts).toEqual(['from text']);
    });
  });
});
