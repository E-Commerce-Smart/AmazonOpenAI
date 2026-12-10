import { describe, expect, it } from 'vitest';
import type { Product } from '@data/models/product.model';
import {
  buyLineFor,
  buyTotal,
  clampPercent,
  costOf,
  foundItems,
  isBuyable,
  isUsable,
  markersOfPhoto,
  mergeCartLines,
  productItemFor,
  quantityOf,
  requirementFor,
  type Placement,
  type RoomItem,
} from './room-scanner.logic';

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

function itemWith(changes: Partial<RoomItem> = {}): RoomItem {
  return { key: '0', kind: 'chair', query: 'chair', quantity: 10, product: productWith(), ...changes };
}

const placement = (changes: Partial<Placement> = {}): Placement => ({ kind: 'stage', item: 'Stage', x: 50, y: 20, reason: '', photoIndex: 0, ...changes });
const rentOnly = productWith({ offerType: 'rent', salePrice: undefined });

describe('which products can be used', () => {
  it('needs a price and the platform currency', () => {
    expect(isUsable(productWith())).toBe(true);
    expect(isUsable(productWith({ currency: 'EUR' }))).toBe(false);
    expect(isUsable(productWith({ salePrice: undefined, rentPriceDaily: undefined }))).toBe(false);
  });

  it('a rent-only product is usable but not buyable', () => {
    expect(isUsable(rentOnly)).toBe(true);
    expect(isBuyable(itemWith({ product: rentOnly }))).toBe(false);
  });
});

describe('units and prices', () => {
  it('uses what the AI asked for, at least 1, at most the stock', () => {
    expect(quantityOf(itemWith({ quantity: 10 }))).toBe(10);
    expect(quantityOf(itemWith({ quantity: 0 }))).toBe(1);
    expect(quantityOf(itemWith({ quantity: 999 }))).toBe(80);
  });

  it('a rent-only product is limited by its total instead', () => {
    expect(quantityOf(itemWith({ product: rentOnly, quantity: 999 }))).toBe(100);
  });

  it('is 0 units and no cost without a product', () => {
    expect(quantityOf(itemWith({ product: null }))).toBe(0);
    expect(costOf(itemWith({ product: null }))).toBe(0);
  });

  it('cost = units x sale price, and rent-only items cost nothing to buy', () => {
    expect(costOf(itemWith({ quantity: 10 }))).toBe(100);
    expect(costOf(itemWith({ product: rentOnly }))).toBe(0);
  });

  it('the total is the sum of the cards', () => {
    const items = [itemWith({ quantity: 10 }), itemWith({ key: '1', quantity: 5 }), itemWith({ key: '2', product: null }), itemWith({ key: '3', product: rentOnly })];

    expect(buyTotal(items)).toBe(150);
    expect(foundItems(items)).toHaveLength(3);
  });
});

describe('markers', () => {
  it('clamps a position to the photo', () => {
    expect(clampPercent(-5)).toBe(0);
    expect(clampPercent(140)).toBe(100);
    expect(clampPercent(42)).toBe(42);
  });

  it('numbers follow the whole list and every photo only gets its own dots', () => {
    const placements = [placement({ item: 'Stage' }), placement({ item: 'Speakers', photoIndex: 1 }), placement({ item: 'Lights' })];

    expect(markersOfPhoto(placements, 0, 2).map((marker) => [marker.number, marker.label])).toEqual([[1, 'Stage'], [3, 'Lights']]);
    expect(markersOfPhoto(placements, 1, 2).map((marker) => [marker.number, marker.label])).toEqual([[2, 'Speakers']]);
  });

  it('a placement that points past the last photo shows on the last photo', () => {
    const placements = [placement({ photoIndex: 5 })];

    expect(markersOfPhoto(placements, 0, 2)).toEqual([]);
    expect(markersOfPhoto(placements, 1, 2)).toHaveLength(1);
  });

  it('links a place to the first found product of the same kind', () => {
    const items = [itemWith({ kind: 'stage', product: null }), itemWith({ key: '1', kind: 'chair' })];

    expect(productItemFor(items, 'chair')?.key).toBe('1');
    expect(productItemFor(items, 'stage')).toBeNull();
  });
});

describe('cart and requirements', () => {
  it('a buy line has the price and the name of the real product', () => {
    expect(buyLineFor(itemWith({ quantity: 10 }))).toMatchObject({ lineId: 'buy-p1', mode: 'buy', quantity: 10, unitPriceSnapshot: 10, nameSnapshot: 'Gold chair', imageSnapshot: 'chair.jpg' });
  });

  it('there is no cart line for a rent-only product or without a product', () => {
    expect(buyLineFor(itemWith({ product: rentOnly }))).toBeNull();
    expect(buyLineFor(itemWith({ product: null }))).toBeNull();
  });

  it('adds units to a line that is already in the cart, up to the stock', () => {
    const existing = [buyLineFor(itemWith({ quantity: 70 }))!];
    const added = [buyLineFor(itemWith({ quantity: 30 }))!];

    expect(mergeCartLines(existing, added, () => 80)[0].quantity).toBe(80);
  });

  it('a requirement points to the real product with its cost', () => {
    expect(requirementFor('e1', itemWith({ kind: 'screen', quantity: 4 }))).toEqual({
      eventId: 'e1',
      label: 'Gold chair',
      category: 'screens',
      quantity: 4,
      priority: 'medium',
      status: 'linked',
      estimatedCost: 40,
      linkedItem: { type: 'product', id: 'p1', mode: 'buy' },
    });
  });

  it('a rent-only requirement has no estimated cost and links as "rent"', () => {
    const requirement = requirementFor('e1', itemWith({ product: rentOnly }));

    expect(requirement?.linkedItem?.mode).toBe('rent');
    expect(requirement).not.toHaveProperty('estimatedCost');
    expect(requirementFor('e1', itemWith({ product: null }))).toBeNull();
  });
});
