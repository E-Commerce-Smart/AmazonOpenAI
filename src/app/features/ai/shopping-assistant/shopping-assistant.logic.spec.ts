// OWNER: Wadea (wadea) — tests of the prompt and the plain functions of the AI Shopping Assistant.
import type { Product } from '@data/models/product.model';
import {
  MAX_ALTERNATIVES,
  MAX_CARDS,
  addBuyLine,
  alternativesFor,
  buyLineFor,
  canBuy,
  canRent,
  priceTextOf,
  quantityToAdd,
  requirementFor,
  stockOf,
  uniqueCards,
  type ShoppingCard,
} from './shopping-assistant.logic';
import { mockShoppingAnswer, parseShoppingOutput, shoppingAssistantPrompt } from './shopping-assistant.prompt';

function makeProduct(changes: Record<string, unknown> = {}): Product {
  return {
    id: 'p1',
    companyId: 'c1',
    name: 'Gold chair',
    images: ['chair.png'],
    offerType: 'both',
    salePrice: 20,
    rentPriceDaily: 4,
    currency: 'JOD',
    quantity: { total: 10, sold: 4 },
    ...changes,
  } as unknown as Product;
}

describe('parseShoppingOutput', () => {
  it('accepts a good answer and cleans it', () => {
    const output = parseShoppingOutput({ reply: ' Here you go ', searchTerms: [' chairs ', '', 5, 'tables', 'sound', 'lights'], quantity: 12.7 });
    expect(output).toEqual({ reply: 'Here you go', searchTerms: ['chairs', 'tables', 'sound'], quantity: 12 });
  });

  it('turns a bad quantity into 0', () => {
    expect(parseShoppingOutput({ reply: 'ok', searchTerms: [], quantity: 'many' }).quantity).toBe(0);
    expect(parseShoppingOutput({ reply: 'ok', searchTerms: [], quantity: -4 }).quantity).toBe(0);
  });

  it('rejects an answer without a reply or search words', () => {
    expect(() => parseShoppingOutput(null)).toThrow();
    expect(() => parseShoppingOutput({ reply: '', searchTerms: [] })).toThrow('reply is missing');
    expect(() => parseShoppingOutput({ reply: 'hi' })).toThrow('searchTerms is missing');
  });
});

describe('shoppingAssistantPrompt', () => {
  it('puts the context, the talk and the message in the prompt', () => {
    const text = shoppingAssistantPrompt.buildPrompt({
      message: 'cheaper please',
      history: [{ role: 'user', text: 'I need chairs' }, { role: 'assistant', text: 'Here are chairs' }],
      context: 'Gold chair',
    });
    expect(text).toContain('looking at: Gold chair');
    expect(text).toContain('Customer: I need chairs');
    expect(text).toContain('Assistant: Here are chairs');
    expect(text).toContain('Customer says: cheaper please');
  });

  it('asks the model for JSON only and never lets it invent products', () => {
    expect(shoppingAssistantPrompt.system).toContain('ONLY with JSON');
    expect(shoppingAssistantPrompt.system).toContain('Never invent');
  });

  it('uses the longest words of the message as demo search words', () => {
    expect(mockShoppingAnswer({ message: 'I need chairs and sound for 100 people', history: [], context: '' }).searchTerms).toEqual(['chairs', 'people']);
  });
});

describe('product helpers', () => {
  it('knows what can be bought and rented', () => {
    expect(canBuy(makeProduct())).toBe(true);
    expect(canBuy(makeProduct({ offerType: 'rent' }))).toBe(false);
    expect(canBuy(makeProduct({ quantity: { total: 4, sold: 4 } }))).toBe(false);
    expect(canRent(makeProduct())).toBe(true);
    expect(canRent(makeProduct({ offerType: 'sale' }))).toBe(false);
  });

  it('writes the price text', () => {
    expect(priceTextOf(makeProduct())).toBe('20.000 JOD · 4.000 JOD per day');
    expect(priceTextOf(makeProduct({ offerType: 'sale' }))).toBe('20.000 JOD');
  });

  it('never adds more than the stock, nor less than 1', () => {
    expect(stockOf(makeProduct())).toBe(6);
    expect(quantityToAdd(0, makeProduct())).toBe(1);
    expect(quantityToAdd(4, makeProduct())).toBe(4);
    expect(quantityToAdd(100, makeProduct())).toBe(6);
  });
});

describe('cart and requirement lines', () => {
  it('builds a buy line from the product', () => {
    expect(buyLineFor(makeProduct(), 3)).toEqual({
      lineId: 'buy-p1',
      itemType: 'product',
      itemId: 'p1',
      companyId: 'c1',
      mode: 'buy',
      quantity: 3,
      unitPriceSnapshot: 20,
      nameSnapshot: 'Gold chair',
      imageSnapshot: 'chair.png',
    });
  });

  it('adds a new line, or adds the quantity to the line that is already there (up to the stock)', () => {
    const line = buyLineFor(makeProduct(), 2);
    expect(addBuyLine([], line, 6)).toEqual([line]);
    expect(addBuyLine([line], line, 6)[0].quantity).toBe(4);
    expect(addBuyLine([buyLineFor(makeProduct(), 5)], line, 6)[0].quantity).toBe(6);
  });

  it('builds a requirement linked to the product', () => {
    expect(requirementFor('e1', makeProduct(), 50, 'buy')).toEqual({
      eventId: 'e1',
      label: 'Gold chair',
      category: 'other',
      quantity: 50,
      priority: 'medium',
      status: 'linked',
      linkedItem: { type: 'product', id: 'p1', mode: 'buy' },
    });
  });
});

describe('uniqueCards', () => {
  it('drops repeated items and keeps at most MAX_CARDS', () => {
    const card = (id: string): ShoppingCard => ({ type: 'product', id, name: id, priceText: '', product: null });
    const many = Array.from({ length: 10 }, (_, index) => card(`p${index}`));
    expect(uniqueCards([card('a'), card('a'), card('b')]).map((item) => item.id)).toEqual(['a', 'b']);
    expect(uniqueCards(many)).toHaveLength(MAX_CARDS);
  });
});

describe('alternativesFor', () => {
  const chair = makeProduct({ id: 'chair', categoryId: 'furniture', status: 'published', salePrice: 20 });
  const other = (id: string, changes: Record<string, unknown> = {}) => makeProduct({ id, categoryId: 'furniture', status: 'published', salePrice: 20, ...changes });

  it('offers other published products of the same category, closest price first', () => {
    const far = other('far', { salePrice: 90 });
    const near = other('near', { salePrice: 22 });
    expect(alternativesFor(chair, [far, near]).map((product) => product.id)).toEqual(['near', 'far']);
  });

  it('never offers the product itself, another category, an unpublished product or a sold-out one', () => {
    const candidates = [
      chair,
      other('sound', { categoryId: 'sound' }),
      other('draft', { status: 'draft' }),
      other('soldOut', { quantity: { total: 3, sold: 3 } }),
    ];
    expect(alternativesFor(chair, candidates)).toEqual([]);
  });

  it('keeps rent products with rent products', () => {
    const rentOnly = makeProduct({ id: 'rentOnly', categoryId: 'furniture', status: 'published', offerType: 'rent', salePrice: undefined, rentPriceDaily: 5 });
    const saleOnly = other('saleOnly', { offerType: 'sale', rentPriceDaily: undefined });
    const rentAlternative = other('rentAlt', { offerType: 'rent', salePrice: undefined, rentPriceDaily: 6 });
    expect(alternativesFor(rentOnly, [saleOnly, rentAlternative]).map((product) => product.id)).toEqual(['rentAlt']);
  });

  it('gives no more than MAX_ALTERNATIVES', () => {
    const many = ['a', 'b', 'c', 'd'].map((id) => other(id));
    expect(alternativesFor(chair, many)).toHaveLength(MAX_ALTERNATIVES);
  });
});
