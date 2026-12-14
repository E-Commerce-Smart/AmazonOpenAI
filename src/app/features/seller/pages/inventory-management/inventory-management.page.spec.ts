import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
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
  it('shows details for a draft product and closes the dialog on a backdrop click', async () => {
    TestBed.configureTestingModule({
      imports: [InventoryManagementPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ companyId: 'company-1' }) } },
        { provide: ProductsRepository, useValue: { list: () => of([{ ...product, status: 'draft' }]) } },
        { provide: RentalsRepository, useValue: { list: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(InventoryManagementPage);
    await fixture.whenStable();
    const dialog = fixture.nativeElement.querySelector('.unit-dialog') as HTMLDialogElement;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
    const inventory = fixture.nativeElement as HTMLElement;
    const detailsButton = [...inventory.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'View product details');
    expect(detailsButton).toBeDefined();
    expect(inventory.querySelector('tbody .stock')?.textContent?.trim()).toBe('In stock');
    detailsButton?.click();
    fixture.detectChanges();
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain(product.name);
    expect(dialog.textContent).toContain(product.description);
    expect(dialog.querySelector('app-status-badge')?.textContent?.trim()).toBe('draft');
    dialog.click();
    expect(fixture.componentInstance.selectedProduct()).toBeNull();
    expect(dialog.open).toBe(false);
  });

  it('accepts Arabic digits and activates a valid quantity', async () => {
    const products = { list: vi.fn(() => of([product])), update: vi.fn(), get: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [InventoryManagementPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: 'company-1' }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: RentalsRepository, useValue: { list: vi.fn(() => of([])) } },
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

  it('submits the form and shows the saved quantity in the table and cards', async () => {
    const persisted = { ...product, quantity: { total: 12, sold: 0 } };
    const products = {
      list: vi.fn(() => of([product])),
      update: vi.fn(() => of(persisted)),
      get: vi.fn(() => of(product)),
    };
    await TestBed.configureTestingModule({
      imports: [InventoryManagementPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: 'company-1' }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: RentalsRepository, useValue: { list: vi.fn(() => of([])) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(InventoryManagementPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.startEdit(page.rows()[0]);
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
    const input = fixture.nativeElement.querySelector('.modal input') as HTMLInputElement;
    input.value = '١٢';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const form = fixture.nativeElement.querySelector('.modal') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(products.update).toHaveBeenCalledWith('product-1', { quantity: { total: 12, sold: 0 } });
    expect(page.rows()[0].summary.total).toBe(12);
    expect(fixture.nativeElement.querySelector('tbody td:nth-child(2)').textContent.trim()).toBe('12');
    expect(page.totalUnits()).toBe(12);
    expect(page.message()).toContain('12 total units');
    expect(dialog.open).toBe(true);
    dialog.click();
    expect(page.message()).toBeNull();
  });
});
