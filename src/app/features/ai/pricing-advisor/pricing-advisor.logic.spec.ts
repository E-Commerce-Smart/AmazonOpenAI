// OWNER: Wadea (wadea) — tests of the pricing advisor maths.
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import { cleanSuggestion, daysInWindow, hasPriceChange, limitPrice, priceChanges, statsFor, type PriceSuggestion, type ProductStats } from './pricing-advisor.logic';
import { parsePricingOutput } from './pricing-advisor.prompt';

const TODAY = '2026-12-09';

const product = {
  id: 'p1',
  offerType: 'both',
  salePrice: 100,
  rentPriceDaily: 10,
  quantity: { total: 5, sold: 3 },
} as unknown as Product;

function rental(startDate: string, endDate: string, quantity = 1, status: Rental['status'] = 'completed'): Rental {
  return { startDate, endDate, quantity, status } as Rental;
}

const stats: ProductStats = {
  rentalsInPeriod: 2,
  unitDaysRented: 20,
  occupancyPercent: 11.1,
  unitsInStock: 2,
  soldUnits: 3,
  currentSalePrice: 100,
  currentRentPriceDaily: 10,
};

describe('daysInWindow', () => {
  it('counts only the days inside the window and not the return day', () => {
    expect(daysInWindow(rental('2026-12-01', '2026-12-04'), '2026-09-10', TODAY)).toBe(3);
    expect(daysInWindow(rental('2026-09-01', '2026-09-12'), '2026-09-10', TODAY)).toBe(2);
  });

  it('is 0 for a rental outside the window', () => {
    expect(daysInWindow(rental('2026-01-01', '2026-01-05'), '2026-09-10', TODAY)).toBe(0);
    expect(daysInWindow(rental('2026-12-20', '2026-12-25'), '2026-09-10', TODAY)).toBe(0);
  });
});

describe('statsFor', () => {
  it('adds up unit-days and counts the rentals', () => {
    const result = statsFor(product, [rental('2026-12-01', '2026-12-04', 2), rental('2026-11-01', '2026-11-03')], TODAY);
    expect(result.rentalsInPeriod).toBe(2);
    expect(result.unitDaysRented).toBe(8);
    // 2 units in stock x 90 days = 180 unit-days
    expect(result.occupancyPercent).toBe(4.4);
    expect(result.unitsInStock).toBe(2);
  });

  it('ignores rentals that were refused, cancelled or only requested', () => {
    const rentals = [rental('2026-12-01', '2026-12-04', 1, 'requested'), rental('2026-12-01', '2026-12-04', 1, 'rejected'), rental('2026-12-01', '2026-12-04', 1, 'cancelled')];
    expect(statsFor(product, rentals, TODAY).rentalsInPeriod).toBe(0);
  });

  it('gives 0 % and no price of a kind the product does not have', () => {
    const rentOnly = { ...product, offerType: 'rent', quantity: { total: 2, sold: 2 } } as unknown as Product;
    const result = statsFor(rentOnly, [rental('2026-12-01', '2026-12-04')], TODAY);
    expect(result.occupancyPercent).toBe(0);
    expect(result.currentSalePrice).toBeNull();
    expect(result.currentRentPriceDaily).toBe(10);
  });
});

describe('limitPrice', () => {
  it('keeps a price within 30 % of the current price', () => {
    expect(limitPrice(100, 200)).toBe(130);
    expect(limitPrice(100, 10)).toBe(70);
    expect(limitPrice(100, 110)).toBe(110);
  });

  it('gives nothing when the product has no such price or the answer is not a number', () => {
    expect(limitPrice(null, 50)).toBeNull();
    expect(limitPrice(100, null)).toBeNull();
    expect(limitPrice(100, Number.NaN)).toBeNull();
  });
});

describe('cleanSuggestion', () => {
  const raw: PriceSuggestion = { suggestedSalePrice: 500, suggestedRentPriceDaily: 10, reason: 'r', expectedEffect: 'e' };

  it('limits the price and drops a price equal to the current one', () => {
    const cleaned = cleanSuggestion(raw, stats);
    expect(cleaned.suggestedSalePrice).toBe(130);
    expect(cleaned.suggestedRentPriceDaily).toBeNull();
  });

  it('drops a price for a kind the product does not have', () => {
    const cleaned = cleanSuggestion(raw, { ...stats, currentSalePrice: null });
    expect(cleaned.suggestedSalePrice).toBeNull();
    expect(hasPriceChange(cleaned)).toBe(false);
  });
});

describe('priceChanges', () => {
  it('contains only the prices that change', () => {
    expect(priceChanges({ suggestedSalePrice: null, suggestedRentPriceDaily: 12, reason: '', expectedEffect: '' })).toEqual({ rentPriceDaily: 12 });
  });
});

describe('parsePricingOutput', () => {
  it('accepts a good answer', () => {
    const result = parsePricingOutput({ suggestedSalePrice: 90, suggestedRentPriceDaily: null, reason: ' Slow demand ', expectedEffect: 'More sales' });
    expect(result).toEqual({ suggestedSalePrice: 90, suggestedRentPriceDaily: null, reason: 'Slow demand', expectedEffect: 'More sales' });
  });

  it('accepts "keep the price" (both prices null) as a real answer', () => {
    const result = parsePricingOutput({ suggestedSalePrice: null, suggestedRentPriceDaily: null, reason: 'No history yet.', expectedEffect: 'No change.' });
    expect(result).toEqual({ suggestedSalePrice: null, suggestedRentPriceDaily: null, reason: 'No history yet.', expectedEffect: 'No change.' });
  });

  it('accepts a missing expectedEffect but rejects a missing reason or an empty answer', () => {
    expect(parsePricingOutput({ suggestedSalePrice: 90, reason: 'r' }).expectedEffect).toBe('');
    expect(() => parsePricingOutput({ suggestedSalePrice: 90, expectedEffect: 'e' })).toThrow();
    expect(() => parsePricingOutput(null)).toThrow();
  });
});
