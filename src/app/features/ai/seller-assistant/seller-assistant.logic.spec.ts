import { describe, expect, it } from 'vitest';
import type { Category } from '@data/models/category.model';
import type { Company } from '@data/models/company.model';
import type { Product } from '@data/models/product.model';
import {
  copyTextOf,
  emptyListing,
  listingChanges,
  matchCategory,
  newDraftProduct,
  parseKeywords,
  parseSpecs,
  specsToText,
  valuesFromAnswer,
  valuesOfProduct,
  type ListingValues,
} from './seller-assistant.logic';

const category = (id: string, name: string, changes: Partial<Category> = {}): Category => ({ id, name, slug: name.toLowerCase().replace(/\W+/g, '-'), type: 'product', isActive: true, ...changes }) as Category;
const categories = [category('c1', 'Furniture'), category('c2', 'Sound & Lighting'), category('c3', 'Old stuff', { isActive: false }), category('c4', 'Venue Hall', { type: 'venue' })];
const company = { id: 'co1', name: 'Gold Rentals', logoUrl: 'logo.png', location: { city: 'Amman' } } as Company;

const filled: ListingValues = { ...emptyListing('Amman'), name: ' Gold chair ', description: ' Nice gold chair for parties ', categoryId: 'c1', keywordsText: 'chair, gold', specsText: 'Color: Gold', salePrice: 25.12345, quantityTotal: 10 };

describe('matchCategory', () => {
  it('finds the real category by name or slug in any letter case', () => {
    expect(matchCategory('furniture', categories)?.id).toBe('c1');
    expect(matchCategory('sound-lighting', categories)?.id).toBe('c2');
  });

  it('finds a category that contains the guess, or the other way round', () => {
    expect(matchCategory('Sound', categories)?.id).toBe('c2');
    expect(matchCategory('Event Furniture Sets', categories)?.id).toBe('c1');
  });

  it('never returns a made-up, inactive or non-product category', () => {
    expect(matchCategory('Spaceships', categories)).toBeNull();
    expect(matchCategory('Old stuff', categories)).toBeNull();
    expect(matchCategory('Venue Hall', categories)).toBeNull();
    expect(matchCategory('  ', categories)).toBeNull();
  });
});

describe('specs and keywords', () => {
  it('turns lines into specifications and skips the bad ones', () => {
    expect(parseSpecs('Color: Gold\nno colon here\nSize:\n: empty\nWeight: 5 kg: light')).toEqual([{ label: 'Color', value: 'Gold' }, { label: 'Weight', value: '5 kg: light' }]);
  });

  it('writes specifications back as lines', () => {
    expect(specsToText([{ label: 'Color', value: 'Gold' }, { label: 'Size', value: 'L' }])).toBe('Color: Gold\nSize: L');
  });

  it('trims keywords, drops empty ones and repeats', () => {
    expect(parseKeywords('chair, gold ,, chair , ')).toEqual(['chair', 'gold']);
  });
});

describe('newDraftProduct', () => {
  const today = new Date('2027-01-10T10:00:00Z');

  it('is ALWAYS a draft without pictures, marked as written with AI, with a snapshot of the company', () => {
    const product = newDraftProduct(filled, company, today);

    expect(product).toMatchObject({
      status: 'draft',
      images: [],
      companyId: 'co1',
      company: { name: 'Gold Rentals', logoUrl: 'logo.png' },
      aiMeta: { generatedByAi: true },
      rating: { average: 0, count: 0 },
      quantity: { total: 10, sold: 0 },
      currency: 'JOD',
      location: { city: 'Amman' },
    });
  });

  it('cleans the text and the numbers', () => {
    const product = newDraftProduct(filled, company, today);

    expect(product).toMatchObject({ name: 'Gold chair', description: 'Nice gold chair for parties', salePrice: 25.123, tags: ['chair', 'gold'], specifications: [{ label: 'Color', value: 'Gold' }] });
  });

  it('is available from today for a year', () => {
    expect(newDraftProduct(filled, company, today).availability).toEqual({ from: '2027-01-10', to: '2028-01-10' });
  });

  it('only keeps the price that matches the offer', () => {
    const rentOnly = newDraftProduct({ ...filled, offerType: 'rent', rentPriceDaily: 4 }, company, today);
    const both = newDraftProduct({ ...filled, offerType: 'both', rentPriceDaily: 4 }, company, today);

    expect(rentOnly).not.toHaveProperty('salePrice');
    expect(rentOnly.rentPriceDaily).toBe(4);
    expect(both).toMatchObject({ salePrice: 25.123, rentPriceDaily: 4 });
  });
});

describe('improving an existing product', () => {
  const product = { id: 'p1', status: 'published', images: ['a.jpg'], quantity: { total: 5, sold: 2 }, offerType: 'both', salePrice: 30, rentPriceDaily: 3, name: 'Old', description: 'Old text', categoryId: 'c1', tags: ['old'], specifications: [{ label: 'Color', value: 'Red' }], condition: 'good', location: { city: 'Irbid' } } as unknown as Product;

  it('changes the text but never the status, pictures or stock', () => {
    const changes = listingChanges({ ...filled, offerType: 'both', rentPriceDaily: null }, product);

    expect(changes).toMatchObject({ name: 'Gold chair', categoryId: 'c1', tags: ['chair', 'gold'] });
    expect(changes).not.toHaveProperty('status');
    expect(changes).not.toHaveProperty('images');
    expect(changes).not.toHaveProperty('quantity');
  });

  it('keeps the price the company already has when the form has none', () => {
    expect(listingChanges({ ...filled, offerType: 'both', salePrice: null, rentPriceDaily: null }, product)).toMatchObject({ salePrice: 30, rentPriceDaily: 3 });
  });

  it('shows the product in the form', () => {
    expect(valuesOfProduct(product)).toMatchObject({ name: 'Old', keywordsText: 'old', specsText: 'Color: Red', salePrice: 30, quantityTotal: 5, city: 'Irbid' });
  });
});

describe('valuesFromAnswer', () => {
  const answer = { name: 'Gold chair', description: 'Nice chair', categoryGuess: 'furniture', keywords: ['chair', 'gold'], specs: [{ label: 'Color', value: 'Gold' }], priceSuggestion: 25 };

  it('fills the form with a REAL category id and the suggested price', () => {
    const { values, isCategoryFound } = valuesFromAnswer(emptyListing('Amman'), answer, categories);

    expect(values).toMatchObject({ name: 'Gold chair', categoryId: 'c1', keywordsText: 'chair, gold', specsText: 'Color: Gold', salePrice: 25, city: 'Amman' });
    expect(isCategoryFound).toBe(true);
  });

  it('leaves the category empty and says so when the guess matches nothing', () => {
    const { values, isCategoryFound } = valuesFromAnswer(emptyListing(), { ...answer, categoryGuess: 'Spaceships' }, categories);

    expect(values.categoryId).toBe('');
    expect(isCategoryFound).toBe(false);
  });

  it('keeps the price and the category the company already has', () => {
    const base = { ...emptyListing(), categoryId: 'c2', salePrice: 99 };

    const { values, isCategoryFound } = valuesFromAnswer(base, { ...answer, categoryGuess: 'Spaceships' }, categories);

    expect(values).toMatchObject({ categoryId: 'c2', salePrice: 99 });
    expect(isCategoryFound).toBe(true);
  });
});

describe('copyTextOf', () => {
  it('writes the name, the description, the keywords and the specifications', () => {
    expect(copyTextOf(filled)).toBe('Gold chair\n\nNice gold chair for parties\n\nKeywords: chair, gold\n\nColor: Gold');
  });

  it('leaves out what is empty', () => {
    expect(copyTextOf({ ...filled, keywordsText: '', specsText: '' })).toBe('Gold chair\n\nNice gold chair for parties');
  });
});
