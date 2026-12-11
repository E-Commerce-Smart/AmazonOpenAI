// OWNER: Wadea (wadea) — tests of the real AI provider (no network: the HTTP call is faked).
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { AiError } from './ai-errors';
import { NVIDIA_MODEL, NvidiaAiProvider } from './nvidia-ai.provider';
import { NVIDIA_IMAGE_MODEL } from './nvidia-image';

function chatAnswer(content: string | null) {
  return { choices: [{ message: { content } }], usage: { prompt_tokens: 11, completion_tokens: 22 } };
}

describe('NvidiaAiProvider', () => {
  let provider: NvidiaAiProvider;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    provider = TestBed.inject(NvidiaAiProvider);
    http = TestBed.inject(HttpTestingController);
  });

  /** Lets the provider run until it has sent its HTTP request, then returns that request. */
  async function nextRequest() {
    for (let attempt = 0; attempt < 20; attempt++) {
      const matches = http.match(environment.aiApiUrl);
      if (matches.length > 0) return matches[0];
      await new Promise((resolve) => setTimeout(resolve));
    }
    throw new Error('the provider did not send a request');
  }

  it('sends the system text, the history and the prompt to the model', async () => {
    const pending = provider.run({
      feature: 'test',
      system: 'Answer with JSON.',
      history: [{ role: 'user', text: 'Hi' }, { role: 'assistant', text: 'Hello' }],
      prompt: 'Plan a party',
    });
    const request = await nextRequest();
    expect(request.request.method).toBe('POST');
    expect(request.request.body.model).toBe(NVIDIA_MODEL);
    // thinking off: otherwise the thinking can use all the tokens and the answer comes back empty
    expect(request.request.body.chat_template_kwargs).toEqual({ enable_thinking: false });
    expect(request.request.body.max_tokens).toBeGreaterThanOrEqual(4000);
    expect(request.request.body.messages).toEqual([
      { role: 'system', content: 'Answer with JSON.' },
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello' },
      { role: 'user', content: 'Plan a party' },
    ]);
    request.flush(chatAnswer('{"ok":true}'));
    await pending;
  });

  it('sends pictures as image parts next to the text', async () => {
    const pending = provider.run({ feature: 'test', prompt: 'What is this?', images: ['data:image/jpeg;base64,AAAA'] });
    const request = await nextRequest();
    expect(request.request.body.messages[0].content).toEqual([
      { type: 'text', text: 'What is this?' },
      { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAAA' } },
    ]);
    request.flush(chatAnswer('A chair'));
    await pending;
  });

  it('reads JSON from the answer (even inside code fences) and the token usage', async () => {
    const pending = provider.run<{ parts: string[] }>({ feature: 'test', prompt: 'Plan' });
    (await nextRequest()).flush(chatAnswer('Here you go:\n```json\n{"parts":["venue"]}\n```'));
    const answer = await pending;
    expect(answer.data).toEqual({ parts: ['venue'] });
    expect(answer.usage).toEqual({ inputTokens: 11, outputTokens: 22 });
    expect(answer.model).toBe(NVIDIA_MODEL);
  });

  it('keeps only well-formed suggested items', async () => {
    const answerText = JSON.stringify({
      suggestedItems: [{ type: 'product', id: '1', reason: 'fits' }, { type: 'spaceship', id: '2' }, { type: 'venue' }],
    });
    const pending = provider.run({ feature: 'test', prompt: 'Find' });
    (await nextRequest()).flush(chatAnswer(answerText));
    const answer = await pending;
    expect(answer.suggestedItems.map((item) => item.id)).toEqual(['1']);
  });

  it('an answer that is plain text still comes back as text with empty data', async () => {
    const pending = provider.run({ feature: 'test', prompt: 'Chat' });
    (await nextRequest()).flush(chatAnswer('Just text'));
    const answer = await pending;
    expect(answer.text).toBe('Just text');
    expect(answer.data).toEqual({});
  });

  it('an empty answer fails with bad-answer', async () => {
    const pending = provider.run({ feature: 'test', prompt: 'Plan' });
    (await nextRequest()).flush(chatAnswer(null));
    await expect(pending).rejects.toMatchObject({ code: 'bad-answer' });
  });

  it('a server error fails with the friendly "failed" error, and 429 with "rate-limited"', async () => {
    const failing = provider.run({ feature: 'test', prompt: 'Plan' });
    (await nextRequest()).flush('boom', { status: 500, statusText: 'Server Error' });
    await expect(failing).rejects.toBeInstanceOf(AiError);
    await expect(failing).rejects.toMatchObject({ code: 'failed' });

    const limited = provider.run({ feature: 'test', prompt: 'Plan' });
    (await nextRequest()).flush('slow down', { status: 429, statusText: 'Too Many Requests' });
    await expect(limited).rejects.toMatchObject({ code: 'rate-limited' });
  });

  it('a 502, 503 or 504 means the AI service is down for a while: "unavailable" with a clear message', async () => {
    for (const status of [502, 503, 504]) {
      const pending = provider.run({ feature: 'test', prompt: 'Plan' });
      (await nextRequest()).flush({ error: { message: 'content safety screening is temporarily unavailable' } }, { status, statusText: 'Service Unavailable' });
      await expect(pending).rejects.toMatchObject({ code: 'unavailable', message: 'The AI service is temporarily down. Please try again in a few minutes.' });
    }
  });
});

describe('NvidiaAiProvider - product image enhancer', () => {
  let provider: NvidiaAiProvider;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    provider = TestBed.inject(NvidiaAiProvider);
    http = TestBed.inject(HttpTestingController);
  });

  async function nextRequestTo(url: string) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const matches = http.match(url);
      if (matches.length > 0) return matches[0];
      await new Promise((resolve) => setTimeout(resolve));
    }
    throw new Error(`no request to ${url}`);
  }

  const request = { feature: 'image-enhancer', images: ['data:image/jpeg;base64,PHOTO'], params: { mode: 'both' } };

  it('describes the photo, then draws a new picture from the description', async () => {
    const pending = provider.run<{ imageUrl: string; isGenerated: boolean; notice: string }>(request);

    const describe = await nextRequestTo(environment.aiApiUrl);
    expect(describe.request.body.messages[1].content[1]).toEqual({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,PHOTO' } });
    describe.flush(chatAnswer('A gold chiavari chair with a cushion.'));

    const draw = await nextRequestTo(environment.aiImageApiUrl);
    expect(draw.request.body.prompt).toContain('A gold chiavari chair with a cushion.');
    expect(draw.request.body.prompt).toContain('pure white studio background');
    expect(draw.request.body).toMatchObject({ width: 1024, height: 1024, steps: 16 });
    draw.flush({ artifacts: [{ base64: 'NEWPICTURE', finishReason: 'SUCCESS' }] });

    const answer = await pending;
    expect(answer.model).toBe(NVIDIA_IMAGE_MODEL);
    expect(answer.data.imageUrl).toBe('data:image/jpeg;base64,NEWPICTURE');
    expect(answer.data.isGenerated).toBe(true);
    expect(answer.data.notice).toContain('not your real photo');
  });

  it('fails with bad-answer when there is no photo', async () => {
    await expect(provider.run({ feature: 'image-enhancer' })).rejects.toMatchObject({ code: 'bad-answer' });
  });

  it('fails with bad-answer when the picture was filtered', async () => {
    const pending = provider.run(request);
    (await nextRequestTo(environment.aiApiUrl)).flush(chatAnswer('A chair.'));
    (await nextRequestTo(environment.aiImageApiUrl)).flush({ artifacts: [{ base64: 'X', finishReason: 'CONTENT_FILTERED' }] });
    await expect(pending).rejects.toMatchObject({ code: 'bad-answer' });
  });

  it('maps a 429 of the image model to rate-limited and other errors to failed', async () => {
    const limited = provider.run(request);
    (await nextRequestTo(environment.aiApiUrl)).flush(chatAnswer('A chair.'));
    (await nextRequestTo(environment.aiImageApiUrl)).flush('slow', { status: 429, statusText: 'Too Many Requests' });
    await expect(limited).rejects.toMatchObject({ code: 'rate-limited' });

    const failing = provider.run(request);
    (await nextRequestTo(environment.aiApiUrl)).flush(chatAnswer('A chair.'));
    (await nextRequestTo(environment.aiImageApiUrl)).flush('boom', { status: 500, statusText: 'Server Error' });
    await expect(failing).rejects.toMatchObject({ code: 'failed' });
  });
});
