import { describe, expect, it } from 'vitest';
import { planLayout, summaryOf, type LayoutSummary } from './layout-optimizer.logic';
import { layoutOptimizerPrompt, parseLayoutAnswer, type LayoutAnswer } from './layout-optimizer.prompt';

function summary(guests = 200, width = 20, length = 30): LayoutSummary {
  return summaryOf(planLayout({ layoutType: 'theatre', guests, room: { width, length }, hasStage: true, screenCount: 0, venueMaxGuests: null }));
}
function mockAnswerOf(value: LayoutSummary): LayoutAnswer {
  if (!layoutOptimizerPrompt.mockAnswer) throw new Error('the prompt has no mock answer');
  return layoutOptimizerPrompt.mockAnswer(value);
}

describe('parseLayoutAnswer', () => {
  it('accepts a good answer', () => {
    expect(parseLayoutAnswer({ explanation: 'Rows face the stage.', tips: ['Keep aisles free.'] })).toEqual({ explanation: 'Rows face the stage.', tips: ['Keep aisles free.'] });
  });

  it('rejects an empty answer or a missing explanation', () => {
    expect(() => parseLayoutAnswer(null)).toThrow();
    expect(() => parseLayoutAnswer({ tips: [] })).toThrow();
    expect(() => parseLayoutAnswer({ explanation: '  ' })).toThrow();
  });

  it('works without tips and drops tips that are not text or are empty', () => {
    expect(parseLayoutAnswer({ explanation: 'Ok.' }).tips).toEqual([]);
    expect(parseLayoutAnswer({ explanation: 'Ok.', tips: ['a', 5, '  ', null, 'b'] }).tips).toEqual(['a', 'b']);
  });

  it('keeps at most 5 tips and cuts long texts', () => {
    const tips = Array.from({ length: 9 }, (_, index) => `tip ${index}`);

    expect(parseLayoutAnswer({ explanation: 'Ok.', tips }).tips).toHaveLength(5);
    expect(parseLayoutAnswer({ explanation: 'x'.repeat(2000) }).explanation).toHaveLength(800);
    expect(parseLayoutAnswer({ explanation: 'Ok.', tips: ['y'.repeat(500)] }).tips[0]).toHaveLength(200);
  });
});

describe('layoutOptimizerPrompt', () => {
  it('names the feature and sends the calculated summary', () => {
    const text = layoutOptimizerPrompt.buildPrompt(summary());

    expect(layoutOptimizerPrompt.feature).toBe('layout-optimizer');
    expect(text).toContain('"guests":200');
    expect(text).toContain('"layoutType":"theatre"');
  });

  it('tells the AI that it must not change the numbers', () => {
    expect(layoutOptimizerPrompt.system).toContain('Never change, add or invent a number');
  });

  it('has a mock answer that the parser accepts again', () => {
    const mock = mockAnswerOf(summary());

    expect(layoutOptimizerPrompt.parse(mock)).toEqual(mock);
  });

  it('says in the mock when all checks passed and names the checks that did not', () => {
    expect(mockAnswerOf(summary()).explanation).toContain('All checks passed');
    expect(mockAnswerOf(summary(300, 8, 10)).explanation).toContain('capacity');
  });
});
