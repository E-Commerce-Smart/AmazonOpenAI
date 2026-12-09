// OWNER: Wadea (wadea) — tests of the picture helpers and of the log shortening.
import { shortenForLog, timeoutFor } from './ai-gateway.service';
import { NVIDIA_IMAGE_MODEL, buildImageBody, buildImagePrompt, readImageUrl } from './nvidia-image';

describe('buildImagePrompt', () => {
  it('asks for a white background and studio light in the default mode', () => {
    const prompt = buildImagePrompt('a red apple', 'both');
    expect(prompt).toContain('a red apple');
    expect(prompt).toContain('pure white studio background');
    expect(prompt).toContain('softbox studio lighting');
  });

  it('only asks for what was chosen', () => {
    expect(buildImagePrompt('a lamp', 'background')).not.toContain('lighting');
    expect(buildImagePrompt('a lamp', 'lighting')).not.toContain('white background');
  });

  it('cuts a very long description', () => {
    expect(buildImagePrompt('x'.repeat(1000), 'both').length).toBeLessThan(1000);
  });
});

describe('buildImageBody', () => {
  it('uses the size and steps of the model', () => {
    expect(buildImageBody('hello')).toEqual({ prompt: 'hello', width: 1024, height: 1024, steps: 16 });
  });
});

describe('readImageUrl', () => {
  it('turns the base64 picture into a data URL', () => {
    expect(readImageUrl({ artifacts: [{ base64: 'AAAA', finishReason: 'SUCCESS' }] })).toBe('data:image/jpeg;base64,AAAA');
  });

  it('rejects an empty, missing or filtered answer', () => {
    expect(() => readImageUrl(null)).toThrow();
    expect(() => readImageUrl({ artifacts: [] })).toThrow();
    expect(() => readImageUrl({ artifacts: [{ base64: 'A', finishReason: 'CONTENT_FILTERED' }] })).toThrow();
  });
});

describe('shortenForLog', () => {
  it('leaves short values and replaces very long texts', () => {
    const result = shortenForLog({ note: 'short', imageUrl: 'x'.repeat(5000), count: 3 });
    expect(result['note']).toBe('short');
    expect(result['count']).toBe(3);
    expect(String(result['imageUrl'])).toContain('5000 characters');
  });
});

describe('timeoutFor', () => {
  it('gives the picture feature more time than the text features', () => {
    expect(timeoutFor('image-enhancer')).toBeGreaterThan(timeoutFor('event-designer'));
    expect(timeoutFor('event-designer')).toBe(30_000);
  });
});

describe('NVIDIA_IMAGE_MODEL', () => {
  it('is written as owner/model (no genai/ prefix) like the x-upstream-model header of the proxy', () => {
    expect(NVIDIA_IMAGE_MODEL).toMatch(/^black-forest-labs\/[a-z0-9.-]+$/);
  });
});
