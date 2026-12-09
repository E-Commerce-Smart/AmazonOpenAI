import { describe, expect, it } from 'vitest';
import type { Company } from '@data/models/company.model';
import type { Product } from '@data/models/product.model';
import type { Service } from '@data/models/service.model';
import {
  catalogForPrompt,
  catalogOf,
  clampQuantity,
  linesFromSuggestion,
  newPackage,
  subtotalOf,
  totalAfterDiscount,
  validDiscount,
  type CatalogEntry,
  type PackageLine,
} from './package-builder.logic';

function product(overrides: Partial<Product> = {}): Product {
  return { id: 'p1', companyId: 'co1', name: 'Gold chair', offerType: 'rent', rentPriceDaily: 5, salePrice: 40, currency: 'JOD', quantity: { total: 20, sold: 5 }, status: 'published', ...overrides } as Product;
}
function service(overrides: Partial<Service> = {}): Service {
  return { id: 's1', companyId: 'co1', name: 'Photographer', pricing: { model: 'fixed', basePrice: 150, currency: 'JOD' }, status: 'published', ...overrides } as Service;
}
const company = { id: 'co1', name: 'Gold Rentals', logoUrl: 'logo.png' } as Company;

const catalog: CatalogEntry[] = [
  { kind: 'product', id: 'p1', name: 'Gold chair', unitPrice: 5, maxQuantity: 15, isPerPerson: false },
  { kind: 'service', id: 's1', name: 'Photographer', unitPrice: 150, maxQuantity: 100, isPerPerson: false },
  { kind: 'service', id: 's2', name: 'Catering staff', unitPrice: 10, maxQuantity: 100, isPerPerson: true },
];

describe('catalogOf', () => {
  it('uses the daily rent for rentable products and the sale price for products only for sale', () => {
    const entries = catalogOf('co1', [product(), product({ id: 'p2', offerType: 'sale', salePrice: 40 })], []);

    expect(entries.map((entry) => entry.unitPrice)).toEqual([5, 40]);
  });

  it('counts only the stock that is left', () => {
    expect(catalogOf('co1', [product()], [])[0].maxQuantity).toBe(15);
  });

  it('keeps only published items of the same company', () => {
    const entries = catalogOf(
      'co1',
      [product(), product({ id: 'x', companyId: 'other' }), product({ id: 'y', status: 'draft' })],
      [service(), service({ id: 'z', companyId: 'other' }), service({ id: 'w', status: 'hidden' })],
    );

    expect(entries.map((entry) => entry.id)).toEqual(['p1', 's1']);
  });

  it('leaves out items with no price, no stock or another currency', () => {
    const entries = catalogOf(
      'co1',
      [product({ id: 'a', rentPriceDaily: undefined, salePrice: undefined }), product({ id: 'b', quantity: { total: 3, sold: 3 } }), product({ id: 'c', currency: 'USD' })],
      [service({ id: 'd', pricing: { model: 'fixed', basePrice: 0, currency: 'JOD' } }), service({ id: 'e', pricing: { model: 'fixed', basePrice: 10, currency: 'EUR' } })],
    );

    expect(entries).toEqual([]);
  });

  it('marks services priced per person', () => {
    const entries = catalogOf('co1', [], [service({ pricing: { model: 'per-person', basePrice: 10, currency: 'JOD' } })]);

    expect(entries[0].isPerPerson).toBe(true);
  });
});

describe('linesFromSuggestion', () => {
  it('builds real lines with the real name and price', () => {
    const { lines, rejectedCount } = linesFromSuggestion([{ id: 'p1', kind: 'product', quantity: 4 }], catalog, 50);

    expect(rejectedCount).toBe(0);
    expect(lines).toEqual([{ kind: 'product', id: 'p1', name: 'Gold chair', unitPrice: 5, quantity: 4, maxQuantity: 15 }]);
  });

  it('rejects unknown ids, a wrong kind and repeated items', () => {
    const { lines, rejectedCount } = linesFromSuggestion(
      [
        { id: 'invented', kind: 'product', quantity: 1 },
        { id: 'p1', kind: 'service', quantity: 1 },
        { id: 'p1', kind: 'product', quantity: 2 },
        { id: 'p1', kind: 'product', quantity: 3 },
      ],
      catalog,
      50,
    );

    expect(lines.map((line) => line.id)).toEqual(['p1']);
    expect(lines[0].quantity).toBe(2);
    expect(rejectedCount).toBe(3);
  });

  it('never goes above the stock and never below one', () => {
    const { lines } = linesFromSuggestion([{ id: 'p1', kind: 'product', quantity: 500 }, { id: 's1', kind: 'service', quantity: 0 }], catalog, 50);

    expect(lines.map((line) => line.quantity)).toEqual([15, 1]);
  });

  it('gives a per-person service one unit per guest, whatever the AI says', () => {
    const { lines } = linesFromSuggestion([{ id: 's2', kind: 'service', quantity: 1 }], catalog, 60);

    expect(lines[0].quantity).toBe(60);
  });
});

describe('clampQuantity', () => {
  it('gives a whole number inside the limits', () => {
    expect(clampQuantity(3.9, 10)).toBe(3);
    expect(clampQuantity(0, 10)).toBe(1);
    expect(clampQuantity(11, 10)).toBe(10);
    expect(clampQuantity(Number.NaN, 10)).toBe(1);
  });
});

describe('totals', () => {
  const lines: PackageLine[] = [
    { kind: 'product', id: 'p1', name: 'Chair', unitPrice: 5.5, quantity: 10, maxQuantity: 15 },
    { kind: 'service', id: 's1', name: 'Photographer', unitPrice: 150, quantity: 1, maxQuantity: 100 },
  ];

  it('adds up the lines', () => {
    expect(subtotalOf(lines)).toBe(205);
    expect(subtotalOf([])).toBe(0);
  });

  it('takes the discount off the total', () => {
    expect(totalAfterDiscount(lines, 10)).toBe(184.5);
    expect(totalAfterDiscount(lines, null)).toBe(205);
  });

  it('ignores a discount that is negative, too big or not a number', () => {
    expect(validDiscount(-5)).toBe(0);
    expect(validDiscount(80)).toBe(0);
    expect(validDiscount(Number.NaN)).toBe(0);
    expect(validDiscount(50)).toBe(50);
    expect(totalAfterDiscount(lines, 80)).toBe(205);
  });

  it('rounds money to two decimals', () => {
    const odd: PackageLine[] = [{ kind: 'product', id: 'p', name: 'x', unitPrice: 0.1, quantity: 3, maxQuantity: 5 }];

    expect(subtotalOf(odd)).toBe(0.3);
  });
});

describe('catalogForPrompt', () => {
  it('sends only ids, kinds, names and prices, and at most 40 items', () => {
    const many = Array.from({ length: 60 }, (_, index): CatalogEntry => ({ kind: 'product', id: `p${index}`, name: 'x', unitPrice: 1, maxQuantity: 9, isPerPerson: false }));
    const sent = catalogForPrompt(many);

    expect(sent).toHaveLength(40);
    expect(Object.keys(sent[0]).sort()).toEqual(['id', 'kind', 'name', 'unitPrice']);
  });
});

describe('newPackage', () => {
  const lines: PackageLine[] = [{ kind: 'product', id: 'p1', name: 'Gold chair', unitPrice: 5, quantity: 4, maxQuantity: 15 }];
  const values = { name: '  Wedding set  ', description: ' Nice ', eventType: 'wedding', attendees: 100, discountPercent: 10 };

  it('is always a draft made by the AI, in JOD', () => {
    const saved = newPackage(values, company, lines);

    expect(saved).toMatchObject({ status: 'draft', isAiGenerated: true, currency: 'JOD', companyId: 'co1', name: 'Wedding set', description: 'Nice' });
    expect(saved.company).toEqual({ name: 'Gold Rentals', logoUrl: 'logo.png' });
  });

  it('copies the lines and computes the price in code', () => {
    const saved = newPackage(values, company, lines);

    expect(saved.items).toEqual([{ itemType: 'product', itemId: 'p1', name: 'Gold chair', quantity: 4, unitPrice: 5 }]);
    expect(saved.totalPrice).toBe(18);
  });

  it('makes a guest range around the number of guests', () => {
    expect(newPackage(values, company, lines).guestRange).toEqual({ min: 80, max: 120 });
    expect(newPackage({ ...values, attendees: 1 }, company, lines).guestRange).toEqual({ min: 1, max: 2 });
  });
});
