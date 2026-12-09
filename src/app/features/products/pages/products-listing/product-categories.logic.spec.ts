import { describe, expect, it } from 'vitest';
import type { Category } from '@data/models/category.model';
import type { Product } from '@data/models/product.model';
import { getProductCategorySlug, PRODUCT_CATEGORY_OPTIONS, productMatchesCategory } from './product-categories.logic';

const sampleProduct: Product = {
  id: 'product-1', createdAt: '', updatedAt: '', companyId: 'company-1', company: { name: 'Supplier', logoUrl: '' },
  categoryId: 'category-1', name: 'Event chair', description: '', images: [], condition: 'good', specifications: [],
  offerType: 'both', currency: 'JOD', quantity: { total: 5, sold: 0 }, availability: { from: '2026-01-01', to: '2027-01-01' },
  location: { city: 'Amman' }, tags: [], rating: { average: 4, count: 1 }, status: 'published',
};

function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'category-1', createdAt: '', updatedAt: '', type: 'product', name: 'Furniture & Seating', slug: 'furniture-seating',
    icon: 'chair', sortOrder: 1, isActive: true, ...overrides,
  };
}

describe('product category alignment', () => {
  it('shows exactly the seven equipment categories from the brief', () => {
    expect(PRODUCT_CATEGORY_OPTIONS.map((item) => item.name)).toEqual([
      'Furniture & Venue Setup Equipment',
      'Sound & Lighting Equipment',
      'Screens & Display Devices',
      'Stages, Platforms & Exhibition Equipment',
      'Decoration & Styling Equipment',
      'Photography & Documentation Equipment',
      'Other Equipment & Supplies',
    ]);
  });

  it('maps an existing furniture category to the brief category', () => {
    expect(getProductCategorySlug(makeCategory(), sampleProduct)).toBe('furniture-venue-setup-equipment');
  });

  it('keeps service and inactive categories out of the equipment filter', () => {
    expect(getProductCategorySlug(makeCategory({ type: 'service' }), sampleProduct)).toBeNull();
    expect(getProductCategorySlug(makeCategory({ isActive: false }), sampleProduct)).toBeNull();
  });

  it('separates display products from stage equipment in the combined legacy category', () => {
    const legacyCategory = makeCategory({ name: 'Stages & Screens', slug: 'stages-screens' });
    const screen = { ...sampleProduct, name: 'LED display screen' };
    expect(getProductCategorySlug(legacyCategory, screen)).toBe('screens-display-devices');
    expect(getProductCategorySlug(legacyCategory, sampleProduct)).toBe('stages-platforms-exhibition-equipment');
  });

  it('matches products using canonical categories and keeps old category ids working', () => {
    const category = makeCategory();
    expect(productMatchesCategory(sampleProduct, [category], 'furniture-venue-setup-equipment')).toBe(true);
    expect(productMatchesCategory(sampleProduct, [category], 'category-1')).toBe(true);
    expect(productMatchesCategory(sampleProduct, [category], 'sound-lighting-equipment')).toBe(false);
  });
});
