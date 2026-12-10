import { describe, expect, it } from 'vitest';
import type { Product } from '@data/models/product.model';
import { imageValidationMessage, matchVisualProducts } from './visual-search.logic';
import { parseVisualSearchOutput } from './visual-search.prompt';

function product(name: string, status: Product['status'] = 'published'): Product {
  return {
    id: name, createdAt: '', updatedAt: '', companyId: 'company', company: { name: 'Supplier', logoUrl: '' },
    categoryId: 'equipment', name, description: '', images: [], condition: 'new', specifications: [],
    offerType: 'sale', salePrice: 10, currency: 'JOD', quantity: { total: 5, sold: 0 },
    availability: { from: '2026-01-01', to: '2027-01-01' }, location: { city: 'Amman' },
    tags: [], rating: { average: 4, count: 1 }, status,
  };
}

describe('visual product search helpers', () => {
  it('validates uploaded images and response shape', () => {
    expect(imageValidationMessage({ type: 'image/png', size: 10 } as File)).toBe('');
    expect(imageValidationMessage({ type: 'text/plain', size: 10 } as File)).toContain('JPEG');
    expect(parseVisualSearchOutput({ label: 'chair', attributes: ['gold'], queries: ['chair'] }).queries).toEqual(['chair']);
    expect(() => parseVisualSearchOutput({ label: '', queries: [] })).toThrow();
  });

  it('finds only published products matching the image terms', () => {
    const matches = matchVisualProducts(['chair'], [product('Chiavari Chair'), product('LED Screen'), product('Hidden Chair', 'hidden')]);
    expect(matches.map((match) => match.product.name)).toEqual(['Chiavari Chair']);
  });

  it('returns no invented products for an unrelated query', () => {
    expect(matchVisualProducts(['flower arrangement'], [product('Chiavari Chair')])).toEqual([]);
  });

  it('matches plural visual terms and tolerates Firebase rows with omitted tags', () => {
    const untagged = product('Chiavari Chair - Gold');
    delete (untagged as Partial<Product>).tags;

    expect(matchVisualProducts(['gold chairs'], [untagged]).map((match) => match.product.name)).toEqual([
      'Chiavari Chair - Gold',
    ]);
  });
});
