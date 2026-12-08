// OWNER: Wadea (wadea) — tests of the rental cart helper.
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CartsRepository } from '@data/repositories/carts.repository';
import { addRentalLine, buildRentalLine, RentalCartService, type CartLine } from './rental-cart.service';

const chair = { id: 'p1', companyId: 'c1', name: 'Gold chair', images: ['chair.jpg'], rentPriceDaily: 10 };
const choice = { startDate: '2026-12-20', endDate: '2026-12-23', quantity: 2 };

function buyLine(itemId: string): CartLine {
  return { lineId: `buy-${itemId}`, itemType: 'product', itemId, companyId: 'c1', mode: 'buy', quantity: 1, unitPriceSnapshot: 5, nameSnapshot: 'Item', imageSnapshot: '' };
}

describe('buildRentalLine', () => {
  it('copies the product name, image and daily price and keeps the chosen dates', () => {
    expect(buildRentalLine(chair, choice)).toMatchObject({
      mode: 'rent',
      itemId: 'p1',
      companyId: 'c1',
      quantity: 2,
      rentStart: '2026-12-20',
      rentEnd: '2026-12-23',
      unitPriceSnapshot: 10,
      nameSnapshot: 'Gold chair',
      imageSnapshot: 'chair.jpg',
    });
  });

  it('works for a product without images', () => {
    expect(buildRentalLine({ ...chair, images: undefined as unknown as string[] }, choice).imageSnapshot).toBe('');
  });
});

describe('addRentalLine', () => {
  it('keeps other lines and replaces an older rental of the same product', () => {
    const older = buildRentalLine(chair, { ...choice, quantity: 5 });
    const items = addRentalLine([buyLine('p1'), older, buyLine('p2')], buildRentalLine(chair, choice));
    expect(items.map((item) => item.lineId)).toEqual(['buy-p1', 'buy-p2', 'rent-p1-2026-12-20-2026-12-23']);
    expect(items.find((item) => item.mode === 'rent')?.quantity).toBe(2);
  });
});

describe('RentalCartService', () => {
  const create = vi.fn();
  const update = vi.fn();
  const list = vi.fn();
  let service: RentalCartService;

  beforeEach(() => {
    create.mockReset().mockImplementation((data) => of({ id: 'new', ...data }));
    update.mockReset().mockImplementation((id, changes) => of({ id, ...changes }));
    list.mockReset();
    TestBed.configureTestingModule({ providers: [{ provide: CartsRepository, useValue: { list, create, update } }] });
    service = TestBed.inject(RentalCartService);
  });

  it('creates the cart when the user has none', async () => {
    list.mockReturnValue(of([]));
    const line = buildRentalLine(chair, choice);
    await service.addToCart('u1', line);
    expect(list).toHaveBeenCalledWith({ userId: 'u1' });
    expect(create).toHaveBeenCalledWith({ userId: 'u1', items: [line] });
  });

  it('adds the line to the existing cart', async () => {
    list.mockReturnValue(of([{ id: 'cart1', userId: 'u1', items: [buyLine('p2')] }]));
    const line = buildRentalLine(chair, choice);
    await service.addToCart('u1', line);
    expect(update).toHaveBeenCalledWith('cart1', { items: [buyLine('p2'), line] });
  });

  it('copes with a stored cart that has no items field (empty lists are not stored)', async () => {
    list.mockReturnValue(of([{ id: 'cart1', userId: 'u1' }]));
    const line = buildRentalLine(chair, choice);
    await service.addToCart('u1', line);
    expect(update).toHaveBeenCalledWith('cart1', { items: [line] });
  });
});
