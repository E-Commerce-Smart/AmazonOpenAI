import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { InventoryItem } from '@data/models/inventory-item.model';
import { InventoryItemsRepository } from '@data/repositories/inventory-items.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConditionCheckerService } from './condition-checker.service';

const item = { id: 'i1', companyId: 'co1', productId: 'p1', code: 'QR-1', condition: 'good', status: 'rented', location: 'Store', history: [] } as unknown as InventoryItem;
const entry = { at: '2026-12-09T10:00:00.000Z', action: 'inspection' as const, byUserId: 'u1', notes: 'ok' };

function create() {
  const items = { list: vi.fn().mockReturnValue(of([item])), update: vi.fn().mockReturnValue(of({})) };
  const products = { list: vi.fn().mockReturnValue(of([{ id: 'p1', name: 'Gold chair' }])) };
  TestBed.configureTestingModule({
    providers: [
      { provide: InventoryItemsRepository, useValue: items },
      { provide: ProductsRepository, useValue: products },
    ],
  });
  return { service: TestBed.inject(ConditionCheckerService), items, products };
}

describe('ConditionCheckerService', () => {
  it('loads the items and products of the company', async () => {
    const { service, items, products } = create();

    const inventory = await service.loadInventory('co1');

    expect(items.list).toHaveBeenCalledWith({ companyId: 'co1' });
    expect(products.list).toHaveBeenCalledWith({ companyId: 'co1' });
    expect(inventory.items).toEqual([item]);
    expect(inventory.products).toHaveLength(1);
  });

  it('gives empty lists when the database has nothing', async () => {
    const { service, items, products } = create();
    items.list.mockReturnValue(of(null));
    products.list.mockReturnValue(of(undefined));

    expect(await service.loadInventory('co1')).toEqual({ items: [], products: [] });
  });

  it('saves only the condition and the history, and returns the updated item', async () => {
    const { service, items } = create();

    const saved = await service.saveInspection(item, 'fair', entry);

    expect(items.update).toHaveBeenCalledWith('i1', { condition: 'fair', history: [entry] });
    expect(saved).toMatchObject({ id: 'i1', status: 'rented', condition: 'fair', history: [entry] });
  });

  it('lets the error through when saving fails', async () => {
    const { service, items } = create();
    items.update.mockImplementation(() => { throw new Error('offline'); });

    await expect(service.saveInspection(item, 'fair', entry)).rejects.toThrow('offline');
  });
});
