import { describe, expect, it } from 'vitest';
import { budgetPlannerPrompt, parseBudgetAnswer } from './budget-planner.prompt';
import { cleanSplit } from './budget-planner.logic';

describe('parseBudgetAnswer', () => {
  it('accepts a good answer and matches category names in any letter case', () => {
    const answer = parseBudgetAnswer({
      split: [{ category: 'venue', percent: 60, reason: 'Big room' }, { category: 'Food', percent: 40, reason: '' }],
      warnings: ['Tight budget'],
      savings: ['Rent chairs'],
    });

    expect(answer.split).toEqual([{ category: 'Venue', percent: 60, reason: 'Big room' }, { category: 'Food', percent: 40, reason: '' }]);
    expect(answer.warnings).toEqual(['Tight budget']);
  });

  it('skips unknown parts, repeated parts and bad percentages', () => {
    const answer = parseBudgetAnswer({
      split: [{ category: 'Fireworks', percent: 10 }, { category: 'Venue', percent: 50 }, { category: 'Venue', percent: 20 }, { category: 'Food', percent: -5 }, { category: 'Decor', percent: 'a lot' }],
    });

    expect(answer.split).toEqual([{ category: 'Venue', percent: 50, reason: '' }]);
    expect(answer.warnings).toEqual([]);
    expect(answer.savings).toEqual([]);
  });

  it('throws when the split is missing or has nothing usable', () => {
    expect(() => parseBudgetAnswer(null)).toThrow();
    expect(() => parseBudgetAnswer({})).toThrow('split is missing');
    expect(() => parseBudgetAnswer({ split: [{ category: 'Fireworks', percent: 100 }] })).toThrow();
  });

  it('keeps only a few short tips', () => {
    const answer = parseBudgetAnswer({ split: [{ category: 'Venue', percent: 100 }], savings: Array.from({ length: 20 }, () => 'x'.repeat(1000)) });

    expect(answer.savings).toHaveLength(5);
    expect(answer.savings[0].length).toBe(300);
  });
});

describe('the mock answer', () => {
  it('is a valid answer, and favours the parts the person cares about', () => {
    const input = { totalBudget: 5000, currency: 'JOD', eventType: 'wedding', attendees: 100, priorities: ['Photo' as const] };
    const mock = budgetPlannerPrompt.mockAnswer?.(input);

    const answer = parseBudgetAnswer(mock);
    const photo = cleanSplit(answer.split).find((part) => part.category === 'Photo');
    const decor = cleanSplit(answer.split).find((part) => part.category === 'Decor');
    expect(photo!.percent).toBeGreaterThan(decor!.percent);
  });

  it('warns when the budget per guest is very low', () => {
    const mock = budgetPlannerPrompt.mockAnswer?.({ totalBudget: 100, currency: 'JOD', eventType: 'other', attendees: 50, priorities: [] });

    expect(mock?.warnings.length).toBeGreaterThan(0);
  });
});
