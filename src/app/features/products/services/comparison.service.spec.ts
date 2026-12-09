import { beforeEach, describe, expect, it } from 'vitest';
import { ComparisonService } from './comparison.service';

describe('ComparisonService', () => {
  beforeEach(() => localStorage.clear());

  it('persists four distinct products and refuses a fifth', () => {
    const comparison = new ComparisonService();
    for (const id of ['chairs', 'lights', 'tables', 'stages'])
      expect(comparison.toggle(id)).toBe(true);
    expect(comparison.toggle('speakers')).toBe(false);
    expect(new ComparisonService().ids()).toEqual(['chairs', 'lights', 'tables', 'stages']);
    comparison.toggle('lights');
    expect(comparison.toggle('speakers')).toBe(true);
  });

  it('recovers from malformed or obsolete saved values', () => {
    localStorage.setItem('marketplace-comparison', '{"ids":"invalid"}');
    expect(new ComparisonService().ids()).toEqual([]);
    localStorage.setItem('marketplace-comparison', '["1","1",2,"3"]');
    const comparison = new ComparisonService();
    expect(comparison.ids()).toEqual(['1', '3']);
    comparison.clear();
    expect(new ComparisonService().ids()).toEqual([]);
  });
});
