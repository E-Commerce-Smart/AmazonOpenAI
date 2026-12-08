import { describe, expect, it } from 'vitest';
import type { Product } from '@data/models/product.model';
import {
  availableUnits,
  cartLineFor,
  costOf,
  defaultModeOf,
  designTotal,
  eventDays,
  isOverBudget,
  isUsable,
  mergeCartLines,
  pricedItems,
  quantityOf,
  requirementFor,
  withMode,
  zoneSubtotal,
  type DesignItem,
  type DesignZone,
} from './event-designer.logic';

function productWith(changes: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    companyId: 'c1',
    name: 'Gold chair',
    images: ['chair.jpg'],
    offerType: 'both',
    salePrice: 10,
    rentPriceDaily: 2,
    currency: 'JOD',
    quantity: { total: 100, sold: 20 },
    ...changes,
  } as Product;
}

function itemWith(changes: Partial<DesignItem> = {}): DesignItem {
  return { key: '0-0', kind: 'chair', query: 'chair', quantity: 10, product: productWith(), mode: 'buy', ...changes };
}

describe('units', () => {
  it('uses what was asked, at least 1', () => {
    expect(quantityOf(itemWith({ quantity: 10 }))).toBe(10);
    expect(quantityOf(itemWith({ quantity: 0 }))).toBe(1);
  });

  it('never gives more than the stock for buying (total minus sold)', () => {
    expect(quantityOf(itemWith({ quantity: 500, mode: 'buy' }))).toBe(80);
  });

  it('never gives more than the total for renting', () => {
    expect(quantityOf(itemWith({ quantity: 500, mode: 'rent' }))).toBe(100);
    expect(availableUnits(productWith(), 'rent')).toBe(100);
  });

  it('is 0 when there is no real product', () => {
    expect(quantityOf(itemWith({ product: null }))).toBe(0);
  });
});

describe('prices', () => {
  it('buy cost = units x sale price', () => {
    expect(costOf(itemWith({ quantity: 10, mode: 'buy' }), 3)).toBe(100);
  });

  it('rent cost = units x daily price x days', () => {
    expect(costOf(itemWith({ quantity: 10, mode: 'rent' }), 3)).toBe(60);
  });

  it('costs nothing without a product', () => {
    expect(costOf(itemWith({ product: null }), 3)).toBe(0);
  });

  it('the total is exactly the sum of the cards, and the zone subtotals add up to it', () => {
    const zones: DesignZone[] = [
      { name: 'Seating', items: [itemWith({ key: '0-0', quantity: 10 }), itemWith({ key: '0-1', quantity: 5, mode: 'rent' })] },
      { name: 'Decor', items: [itemWith({ key: '1-0', quantity: 2 }), itemWith({ key: '1-1', product: null })] },
    ];
    const cards = zones.flatMap((zone) => zone.items).map((item) => costOf(item, 2));

    expect(designTotal(zones, 2)).toBe(cards.reduce((total, cost) => total + cost, 0));
    expect(zoneSubtotal(zones[0], 2) + zoneSubtotal(zones[1], 2)).toBe(designTotal(zones, 2));
  });

  it('is over the budget only when the total is bigger', () => {
    expect(isOverBudget(100.001, 100)).toBe(true);
    expect(isOverBudget(100, 100)).toBe(false);
  });
});

describe('days', () => {
  it('does not bill the return day', () => {
    expect(eventDays('2027-01-10', '2027-01-13')).toBe(3);
  });

  it('is at least 1 day', () => {
    expect(eventDays('2027-01-10', '2027-01-10')).toBe(1);
  });
});

describe('which products can be used', () => {
  it('needs a price and the platform currency', () => {
    expect(isUsable(productWith())).toBe(true);
    expect(isUsable(productWith({ currency: 'USD' }))).toBe(false);
    expect(isUsable(productWith({ salePrice: undefined, rentPriceDaily: undefined }))).toBe(false);
  });

  it('a product that is sold out can still be used when it can be rented', () => {
    expect(isUsable(productWith({ quantity: { total: 5, sold: 5 } }))).toBe(true);
    expect(defaultModeOf(productWith({ quantity: { total: 5, sold: 5 } }))).toBe('rent');
  });

  it('buying is the first choice', () => {
    expect(defaultModeOf(productWith())).toBe('buy');
  });
});

describe('zones', () => {
  it('only the items with a real product are priced', () => {
    const zones: DesignZone[] = [{ name: 'Seating', items: [itemWith(), itemWith({ key: '0-1', product: null })] }];

    expect(pricedItems(zones)).toHaveLength(1);
  });

  it('withMode changes one item only', () => {
    const zones: DesignZone[] = [{ name: 'Seating', items: [itemWith({ key: 'a' }), itemWith({ key: 'b' })] }];

    const changed = withMode(zones, 'b', 'rent');

    expect(changed[0].items.map((item) => item.mode)).toEqual(['buy', 'rent']);
    expect(zones[0].items[1].mode).toBe('buy'); // the old list is untouched
  });
});

describe('cart lines', () => {
  it('a buy line has no dates', () => {
    const line = cartLineFor(itemWith({ quantity: 10 }), '2027-01-10', '2027-01-12');

    expect(line).toMatchObject({ lineId: 'buy-p1', mode: 'buy', quantity: 10, unitPriceSnapshot: 10, nameSnapshot: 'Gold chair', imageSnapshot: 'chair.jpg' });
    expect(line).not.toHaveProperty('rentStart');
  });

  it('a rent line carries the dates of the event', () => {
    const line = cartLineFor(itemWith({ mode: 'rent' }), '2027-01-10', '2027-01-12');

    expect(line).toMatchObject({ lineId: 'rent-p1-2027-01-10-2027-01-12', mode: 'rent', rentStart: '2027-01-10', rentEnd: '2027-01-12', unitPriceSnapshot: 2 });
  });

  it('there is no line without a product', () => {
    expect(cartLineFor(itemWith({ product: null }), '2027-01-10', '2027-01-12')).toBeNull();
  });

  it('adds units to a line that is already in the cart, up to the limit', () => {
    const existing = [cartLineFor(itemWith({ quantity: 70 }), 'a', 'b')!];
    const added = [cartLineFor(itemWith({ quantity: 30 }), 'a', 'b')!, cartLineFor(itemWith({ product: productWith({ id: 'p2' }) }), 'a', 'b')!];

    const merged = mergeCartLines(existing, added, () => 80);

    expect(merged.map((line) => [line.lineId, line.quantity])).toEqual([['buy-p1', 80], ['buy-p2', 10]]);
  });
});

describe('requirements', () => {
  it('points to the real product with the cost and a category of the checklist', () => {
    const requirement = requirementFor('e1', itemWith({ kind: 'lighting', quantity: 4, mode: 'rent' }), 2);

    expect(requirement).toEqual({
      eventId: 'e1',
      label: 'Gold chair',
      category: 'sound-lighting',
      quantity: 4,
      priority: 'medium',
      status: 'linked',
      estimatedCost: 16,
      linkedItem: { type: 'product', id: 'p1', mode: 'rent' },
    });
  });

  it('there is no requirement without a product', () => {
    expect(requirementFor('e1', itemWith({ product: null }), 2)).toBeNull();
  });
});
