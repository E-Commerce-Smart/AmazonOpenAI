import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
import { InventoryItemsRepository } from '@data/repositories/inventory-items.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { InventoryManagementPage } from './inventory-management.page';

const product = {
  id: 'product-1', companyId: 'company-1', categoryId: 'furniture', name: 'Chiavari chair',
  description: 'An event chair used to verify inventory persistence.', images: [], condition: 'new',
  specifications: [], offerType: 'both', salePrice: 35, rentPriceDaily: 4, currency: 'JOD',
  quantity: { total: 40, sold: 0 }, availability: { from: '2026-12-10', to: '2027-12-10' },
  location: { city: 'Amman' }, tags: [], rating: { average: 0, count: 0 }, status: 'published',
  company: { name: 'Test company', logoUrl: '' }, createdAt: '2026-12-09T00:00:00.000Z',
  updatedAt: '2026-12-09T00:00:00.000Z',
} as Product;

describe('InventoryManagementPage', () => {
  it('accepts Arabic digits and activates a valid quantity', async () => {
    const products = { list: vi.fn(() => of([product])), update: vi.fn(), get: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [InventoryManagementPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: 'company-1' }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: RentalsRepository, useValue: { list: vi.fn(() => of([])) } },
        { provide: InventoryItemsRepository, useValue: { list: vi.fn(() => of([])) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(InventoryManagementPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.startEdit(page.rows()[0]);
    const input = document.createElement('input');
    input.value = '١٢';
    page.setTotalQuantity({ target: input } as unknown as Event);

    expect(input.value).toBe('12');
    expect(page.totalQuantity.value).toBe(12);
    expect(page.totalQuantity.valid).toBe(true);
  });

  it('writes the new total, reads it back, and shows the persisted quantity', async () => {
    const persisted = { ...product, quantity: { total: 12, sold: 0 } };
    const products = {
      list: vi.fn(() => of([product])),
      update: vi.fn(() => of(persisted)),
      get: vi.fn(() => of(persisted)),
    };
    await TestBed.configureTestingModule({
      imports: [InventoryManagementPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: 'company-1' }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: RentalsRepository, useValue: { list: vi.fn(() => of([])) } },
        { provide: InventoryItemsRepository, useValue: { list: vi.fn(() => of([])) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(InventoryManagementPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.startEdit(page.rows()[0]);
    page.totalQuantity.setValue(12);
    await page.saveTotal();

    expect(products.update).toHaveBeenCalledWith('product-1', { quantity: { total: 12, sold: 0 } });
    expect(products.get).toHaveBeenCalledWith('product-1');
    expect(page.rows()[0].summary.total).toBe(12);
    expect(page.message()).toContain('12 total units');
  });
});
