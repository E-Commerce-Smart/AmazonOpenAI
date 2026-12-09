import { describe, expect, it } from 'vitest';
import { conditionCheckerPrompt, parseCheckAnswer, type CheckAnswer, type CheckInput } from './condition-checker.prompt';

const good = { rating: 'fair', findings: [{ type: 'scratch', severity: 'low', note: 'A scratch.' }], confidence: 0.8 };

describe('parseCheckAnswer', () => {
  it('accepts a good answer', () => {
    expect(parseCheckAnswer(good)).toEqual({ rating: 'fair', findings: [{ type: 'scratch', severity: 'low', note: 'A scratch.' }], confidence: 0.8 });
  });

  it('understands other words for the same rating', () => {
    expect(parseCheckAnswer({ ...good, rating: 'Poor' }).rating).toBe('damaged');
    expect(parseCheckAnswer({ ...good, rating: 'excellent' }).rating).toBe('new');
    expect(parseCheckAnswer({ ...good, rating: 'needs repair' }).rating).toBe('needs-repair');
  });

  it('rejects an unknown or missing rating and an empty answer', () => {
    expect(() => parseCheckAnswer({ ...good, rating: 'wonderful' })).toThrow();
    expect(() => parseCheckAnswer({ findings: [] })).toThrow();
    expect(() => parseCheckAnswer(null)).toThrow();
  });

  it('turns an unknown finding type into "other" and an unknown severity into "medium"', () => {
    const answer = parseCheckAnswer({ ...good, findings: [{ type: 'weird', severity: 'huge', note: 'Odd.' }] });

    expect(answer.findings).toEqual([{ type: 'other', severity: 'medium', note: 'Odd.' }]);
  });

  it('drops findings without a note, keeps at most ten and cuts long notes', () => {
    const many = Array.from({ length: 15 }, () => ({ type: 'dent', severity: 'low', note: 'x'.repeat(300) }));
    const answer = parseCheckAnswer({ ...good, findings: [null, { type: 'dent', severity: 'low' }, ...many] });

    expect(answer.findings.length).toBeLessThanOrEqual(10);
    expect(answer.findings.every((finding) => finding.note.length <= 200)).toBe(true);
  });

  it('accepts an answer without findings', () => {
    expect(parseCheckAnswer({ rating: 'new', confidence: 0.9 }).findings).toEqual([]);
  });

  it('keeps the confidence between 0 and 1 and says "not sure" when it is unusable', () => {
    expect(parseCheckAnswer({ ...good, confidence: 5 }).confidence).toBe(1);
    expect(parseCheckAnswer({ ...good, confidence: -2 }).confidence).toBe(0);
    expect(parseCheckAnswer({ ...good, confidence: 'high' }).confidence).toBe(0);
    expect(parseCheckAnswer({ ...good, confidence: undefined }).confidence).toBe(0);
  });
});

describe('conditionCheckerPrompt', () => {
  const input = { productName: 'Gold chair', currentCondition: 'good' as const, photoCount: 2, moment: 'after' as const };

  // The mock answer is optional on the shared prompt type, but this prompt always has one.
  function mockAnswerOf(value: CheckInput): CheckAnswer {
    if (!conditionCheckerPrompt.mockAnswer) throw new Error('the prompt has no mock answer');
    return conditionCheckerPrompt.mockAnswer(value);
  }

  it('names the feature and the item in the prompt', () => {
    expect(conditionCheckerPrompt.feature).toBe('condition-checker');
    expect(conditionCheckerPrompt.buildPrompt(input)).toContain('Gold chair');
    expect(conditionCheckerPrompt.buildPrompt(input)).toContain('2 photo(s)');
  });

  it('has a mock answer that the parser accepts again', () => {
    const mock = mockAnswerOf(input);

    expect(conditionCheckerPrompt.parse(mock)).toEqual(mock);
  });

  it('does not let the mock call a new item perfect', () => {
    expect(mockAnswerOf({ ...input, currentCondition: 'new' }).rating).toBe('good');
    expect(mockAnswerOf({ ...input, currentCondition: 'damaged' }).rating).toBe('damaged');
  });
});
