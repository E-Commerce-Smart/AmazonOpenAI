import { describe, expect, it } from 'vitest';
import type { Product } from '@data/models/product.model';
import { estimateQuantity, matchEquipment } from './equipment-recommendation.logic';
import { parseRecommendationOutput } from './equipment-recommendation.prompt';

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: 'chair-1', createdAt: '', updatedAt: '', companyId: 'company-1',
    company: { name: 'Amman Events', logoUrl: '' }, categoryId: 'furniture',
    name: 'Chiavari Chair', description: 'Gold event seating', images: [], condition: 'good',
    specifications: [], offerType: 'both', salePrice: 10, rentPriceDaily: 2, currency: 'JOD',
    quantity: { total: 20, sold: 5 }, availability: { from: '2026-01-01', to: '2027-01-01' },
    location: { city: 'Amman' }, tags: ['seating', 'chair'], rating: { average: 4.5, count: 3 }, status: 'published',
    ...overrides,
  };
}

describe('equipment recommendation logic', () => {
  it('parses a valid answer and rejects malformed answers', () => {
    expect(parseRecommendationOutput({ items: [{ query: 'chair', why: 'Guest seating' }] }).items).toHaveLength(1);
    expect(() => parseRecommendationOutput({ items: [{ query: '', why: '' }] })).toThrow();
  });

  it('calculates quantities from guest count instead of trusting the model', () => {
    expect(estimateQuantity(product(), 80)).toBe(80);
    expect(estimateQuantity(product({ name: 'Banquet Table', tags: [] }), 80)).toBe(10);
    expect(estimateQuantity(product({ name: 'LED Screen', tags: [] }), 80)).toBe(1);
  });

  it('returns only real, published catalog products and reports current availability', () => {
    const chair = product();
    const hidden = product({ id: 'draft-1', status: 'draft' });
    const matches = matchEquipment(
      [{ query: 'chair', why: 'Seating for guests.' }],
      [chair, hidden],
      [],
      12,
    );
    expect(matches.map((match) => match.product.id)).toEqual(['chair-1']);
    expect(matches[0]).toMatchObject({ quantity: 12, available: 15 });
  });

  it('handles Firebase rows where empty tag arrays were omitted and matches plural AI keywords', () => {
    const untagged = product({ name: 'Chiavari Chair - Gold' });
    delete (untagged as Partial<Product>).tags;

    const matches = matchEquipment(
      [{ query: 'Chiavari wedding chairs gold', why: 'Gold seating for guests.' }],
      [untagged],
      [],
      80,
    );

    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ quantity: 80, available: 15 });
  });
});
