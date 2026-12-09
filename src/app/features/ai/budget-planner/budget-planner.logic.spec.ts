import { describe, expect, it } from 'vitest';
import {
  BIG_SHARE_PERCENT,
  BUDGET_CATEGORIES,
  addAmounts,
  allocationsToSave,
  cleanSplit,
  overspendWarnings,
  toWholePercents,
  type SplitSuggestion,
} from './budget-planner.logic';

const sum = (numbers: number[]) => numbers.reduce((total, value) => total + value, 0);
const suggestion = (category: SplitSuggestion['category'], percent: number): SplitSuggestion => ({ category, percent, reason: '' });

describe('toWholePercents', () => {
  it('always adds up to exactly 100', () => {
    for (const values of [[1, 1, 1], [33.3, 33.3, 33.3], [10, 20, 30, 40], [0.1, 0.2, 0.7], [7, 7, 7, 7, 7, 7]]) {
      expect(sum(toWholePercents(values))).toBe(100);
    }
  });

  it('keeps the proportions and gives whole numbers', () => {
    expect(toWholePercents([50, 25, 25])).toEqual([50, 25, 25]);
    expect(toWholePercents([1, 1, 1])).toEqual([34, 33, 33]);
  });

  it('ignores negative, missing and non-number values', () => {
    expect(toWholePercents([-5, Number.NaN, 10, 10])).toEqual([0, 0, 50, 50]);
  });

  it('gives zeros when there is nothing to share', () => {
    expect(toWholePercents([0, 0])).toEqual([0, 0]);
  });
});

describe('cleanSplit', () => {
  it('fixes percentages that do not add up to 100', () => {
    const split = cleanSplit([suggestion('Venue', 50), suggestion('Food', 30), suggestion('Decor', 40)]);

    expect(sum(split.map((part) => part.percent))).toBe(100);
  });

  it('keeps the order of the categories and drops parts without a share', () => {
    const split = cleanSplit([suggestion('Photo', 20), suggestion('Venue', 80), suggestion('Decor', 0)]);

    expect(split.map((part) => part.category)).toEqual(['Venue', 'Photo']);
    expect(BUDGET_CATEGORIES.indexOf('Venue')).toBeLessThan(BUDGET_CATEGORIES.indexOf('Photo'));
  });
});

describe('addAmounts', () => {
  it('calculates amount = percent x budget', () => {
    const lines = addAmounts([suggestion('Venue', 60), suggestion('Food', 40)], 1000);

    expect(lines.map((line) => line.amount)).toEqual([600, 400]);
  });

  it('makes the amounts add up to the budget even when cents do not divide', () => {
    const lines = addAmounts([suggestion('Venue', 34), suggestion('Food', 33), suggestion('Decor', 33)], 100.01);

    expect(Math.round(sum(lines.map((line) => line.amount)) * 100)).toBe(10001);
  });
});

describe('overspendWarnings', () => {
  const lines = addAmounts([suggestion('Venue', 40), suggestion('Food', 60)], 1000);

  it('has no warning when everything fits', () => {
    expect(overspendWarnings(lines, [{ category: 'Venue', planned: 100, actual: 100 }], 1000, 'JOD')).toEqual([]);
  });

  it('warns when more was already spent on a part than the new plan gives it', () => {
    const warnings = overspendWarnings(lines, [{ category: 'venue', planned: 300, actual: 500 }], 1000, 'JOD');

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('Venue');
  });

  it('warns when the money already spent is more than the whole budget', () => {
    const warnings = overspendWarnings(lines, [{ category: 'Other', planned: 0, actual: 1500 }], 1000, 'JOD');

    expect(warnings[0]).toContain('more than the whole budget');
  });

  it('warns when one part takes a very big share', () => {
    const bigShare = addAmounts([suggestion('Venue', BIG_SHARE_PERCENT + 10), suggestion('Food', 100 - BIG_SHARE_PERCENT - 10)], 1000);

    expect(overspendWarnings(bigShare, [], 1000, 'JOD')[0]).toContain('Venue');
  });
});

describe('allocationsToSave', () => {
  it('keeps what was already spent and the old parts that are not in the new plan', () => {
    const lines = addAmounts([suggestion('Venue', 100)], 1000);
    const existing = [
      { category: 'venue', planned: 300, actual: 120 },
      { category: 'Music', planned: 50, actual: 40 },
    ];

    expect(allocationsToSave(lines, existing)).toEqual([
      { category: 'Venue', planned: 1000, actual: 120 },
      { category: 'Music', planned: 50, actual: 40 },
    ]);
  });
});
