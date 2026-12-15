import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { Order } from '@data/models/order.model';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { InventoryItemsRepository } from '@data/repositories/inventory-items.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { ManageProductsPage } from './manage-products.page';

function product(name = 'Wireless microphone'): Product {
  return { id: 'product-1', createdAt: '2026-12-10T00:00:00.000Z', updatedAt: '2026-12-10T00:00:00.000Z', companyId: 'company-1', company: { name: 'Test company', logoUrl: '' }, categoryId: 'audio', name, description: 'A reliable wireless microphone for professional event sound.', images: ['https://example.com/microphone.jpg'], condition: 'new', specifications: [{ label: 'Range', value: '50 metres' }], offerType: 'sale', salePrice: 120, currency: 'JOD', quantity: { total: 8, sold: 0 }, rentalTerms: { minDays: 1, maxDays: 30, depositAmount: 0, deliveryFee: 0, lateFeePerDay: 0, earlyReturnPolicy: 'no-refund', cancellationPolicy: 'Contact the company before the rental starts.' }, availability: { from: '2027-01-10', to: '2028-01-10', blockedDates: [] }, location: { city: 'Amman' }, tags: ['audio'], rating: { average: 0, count: 0 }, status: 'draft' };
}

describe('ManageProductsPage', () => {
  it('searches while typing and clears the query without resetting the category', async () => {
    const audio = product();
    const lighting = { ...product('Stage lighting'), id: 'product-2', categoryId: 'lighting' };
    TestBed.configureTestingModule({
      imports: [ManageProductsPage],
      providers: [
        provideRouter([]),
        { provide: InventoryItemsRepository, useValue: { list: () => of([]) } },
        { provide: OrdersRepository, useValue: { list: () => of([]) } },
        { provide: RentalsRepository, useValue: { list: () => of([]) } },
        { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ companyId: 'company-1' }) } },
        { provide: ProductsRepository, useValue: { list: () => of([audio, lighting]) } },
        { provide: CategoriesRepository, useValue: { list: () => of([{ id: 'audio', name: 'Audio' }, { id: 'lighting', name: 'Lighting' }]) } },
      ],
    });
    const fixture = TestBed.createComponent(ManageProductsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    const search = fixture.nativeElement.querySelector('input[type=search]') as HTMLInputElement;
    const category = fixture.nativeElement.querySelector('.live-filter-bar select') as HTMLSelectElement;
    category.value = 'audio';
    category.dispatchEvent(new Event('change'));
    page.page.set(2);
    search.value = 'no match';
    search.dispatchEvent(new Event('input'));
    expect(page.filteredProducts()).toEqual([]);
    expect(page.page()).toBe(1);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.clear-search').click();
    fixture.detectChanges();
    expect(search.value).toBe('');
    expect(category.value).toBe('audio');
    expect(page.filteredProducts()).toEqual([audio]);
  });

  it('validates required rows, creates, edits, and reads the saved product back', async () => {
    let persisted = product();
    const products = { list: vi.fn(() => of([])), create: vi.fn(() => of(persisted)), update: vi.fn(() => of(persisted)), get: vi.fn(() => of(persisted)), delete: vi.fn() };
    await TestBed.configureTestingModule({ imports: [ManageProductsPage], providers: [provideRouter([]), { provide: InventoryItemsRepository, useValue: { list: () => of([]) } }, { provide: OrdersRepository, useValue: { list: () => of([]) } }, { provide: RentalsRepository, useValue: { list: () => of([]) } }, { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: 'company-1', displayName: 'Test company', avatarUrl: '' }) } }, { provide: ProductsRepository, useValue: products }, { provide: CategoriesRepository, useValue: { list: vi.fn(() => of([{ id: 'audio', name: 'Audio' }])) } }] }).compileComponents();
    const fixture = TestBed.createComponent(ManageProductsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;

    page.openCreate();
    fixture.detectChanges();
    const form = (fixture.nativeElement as HTMLElement).querySelector('.listing-form');
    expect(form?.textContent).toContain('Daily rental price');
    expect(form?.textContent).toContain('Weekly rental price');
    const rentalPriceInputs = Array.from(form?.querySelectorAll<HTMLInputElement>('.rental-price') ?? []);
    expect(rentalPriceInputs.map((input) => input.step)).toEqual(['any', 'any']);
    await page.save();
    expect(page.saveError()).toContain('required field');
    expect(products.create).not.toHaveBeenCalled();

    page.form.patchValue({ name: persisted.name, categoryId: 'audio', description: persisted.description, salePrice: 120, quantityTotal: 8, city: 'Amman' });
    page.specifications.at(0).patchValue({ label: 'Range', value: '50 metres' });
    page.images.at(0).setValue('https://example.com/microphone.jpg');
    await page.save();
    expect(products.create).toHaveBeenCalledOnce();
    expect(products.get).toHaveBeenCalledWith('product-1');

    const existing = { ...page.products()[0], availability: { from: '2020-01-01', to: '2021-01-01' } };
    persisted = { ...existing, name: 'Updated wireless microphone' };
    page.openEdit(existing);
    page.form.controls.availableFrom.setValue('2019-01-01');
    expect(page.form.controls.availableFrom.hasError('pastDate')).toBe(true);
    page.form.controls.availableFrom.setValue(existing.availability.from);
    page.form.controls.name.setValue(persisted.name);
    await page.save();
    expect(products.update).toHaveBeenCalledWith('product-1', expect.objectContaining({
      name: persisted.name,
      availability: expect.objectContaining(existing.availability),
    }));
    expect(page.products()[0].name).toBe(persisted.name);
  });
  it('shows a reason in the dialog when inventory blocks deletion and fails closed if checks fail', async () => {
    const microphone = product();
    const products = { list: vi.fn(() => of([microphone])), delete: vi.fn(() => of(undefined)) };
    const units = {
      list: vi.fn()
        .mockReturnValueOnce(of([{ id: 'unit-1', productId: microphone.id, companyId: microphone.companyId, status: 'rented', currentRentalId: 'rental-1' }]))
        .mockReturnValueOnce(throwError(() => new Error('Tracking unavailable')))
        .mockReturnValue(of([])),
    };
    TestBed.configureTestingModule({
      imports: [ManageProductsPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ companyId: 'company-1' }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: CategoriesRepository, useValue: { list: () => of([]) } },
        { provide: InventoryItemsRepository, useValue: units },
        { provide: OrdersRepository, useValue: { list: () => of([]) } },
        { provide: RentalsRepository, useValue: { list: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(ManageProductsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;

    await page.requestDelete(microphone);
    expect(units.list).toHaveBeenCalledWith({ productId: microphone.id });
    expect(products.delete).not.toHaveBeenCalled();
    expect(page.deleteBlocked()).toBe(true);
    expect(page.deleteMessage()).toContain('inventory unit(s) are in use');
    expect(page.products()).toEqual([microphone]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alertdialog"]')?.textContent).toContain('inventory unit(s) are in use');

    page.cancelDelete();
    await page.requestDelete(microphone);
    expect(products.delete).not.toHaveBeenCalled();
    expect(page.deleteBlocked()).toBe(true);
    expect(page.deleteMessage()).toContain('could not be checked');

    page.cancelDelete();
    await page.requestDelete(microphone);
    expect(page.deleteBlocked()).toBe(false);
    await page.deleteProduct();
    expect(products.delete).toHaveBeenCalledOnce();
    expect(products.delete).toHaveBeenCalledWith(microphone.id);
    expect(page.products()).toEqual([]);
  });

  it('removes unused inventory records after confirmation when no customers requested the product', async () => {
    const item = { ...product(), status: 'published' as const };
    const records = ['unit-1', 'unit-2'].map((id) => ({ id, companyId: item.companyId, productId: item.id, status: 'available', history: [{ action: 'inspection', notes: 'Unit created and added to inventory.' }] }));
    const units = { list: vi.fn(() => of(records)), delete: vi.fn(() => of(undefined)) };
    const products = { list: vi.fn(() => of([item])), delete: vi.fn(() => of(undefined)) };
    await TestBed.configureTestingModule({
      imports: [ManageProductsPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ companyId: item.companyId }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: CategoriesRepository, useValue: { list: () => of([]) } },
        { provide: InventoryItemsRepository, useValue: units },
        { provide: OrdersRepository, useValue: { list: () => of([]) } },
        { provide: RentalsRepository, useValue: { list: () => of([]) } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ManageProductsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    await page.requestDelete(item);
    expect(page.deleteBlocked()).toBe(false);
    expect(page.deleteMessage()).toContain('2 unused inventory record(s)');
    expect(units.delete).not.toHaveBeenCalled();
    await page.deleteProduct();
    expect(units.delete).toHaveBeenCalledWith('unit-1');
    expect(units.delete).toHaveBeenCalledWith('unit-2');
    expect(products.delete).toHaveBeenCalledWith(item.id);
  });

  it('tells the seller a draft with no customer links is safe to delete', async () => {
    const draft = product();
    const products = { list: vi.fn(() => of([draft])), delete: vi.fn(() => of(undefined)) };
    const units = { list: vi.fn(() => of([])) };
    const orders = { list: vi.fn(() => of([])) };
    const rentals = { list: vi.fn(() => of([])) };
    await TestBed.configureTestingModule({
      imports: [ManageProductsPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: 'company-1' }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: CategoriesRepository, useValue: { list: () => of([]) } },
        { provide: InventoryItemsRepository, useValue: units },
        { provide: OrdersRepository, useValue: orders },
        { provide: RentalsRepository, useValue: rentals },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ManageProductsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;

    await page.requestDelete(draft);
    expect(page.productToDelete()).toBe(draft);
    expect(page.deleteMessage()).toContain('This draft has no customer orders or rental requests');
    expect(orders.list).toHaveBeenCalledWith({ companyId: draft.companyId });
    expect(rentals.list).toHaveBeenCalledWith({ companyId: draft.companyId, productId: draft.id });

    await page.deleteProduct();
    expect(products.delete).toHaveBeenCalledWith(draft.id);

    page.cancelDelete();
    const published = { ...draft, id: 'published-product', status: 'published' as const };
    await page.requestDelete(published);
    expect(page.deleteMessage()).toContain('Deleting this published product will remove it from the marketplace');
  });

  it('warns about linked customer orders before allowing a confirmed deletion', async () => {
    const listed = { ...product(), status: 'published' as const };
    const linkedOrder = { id: 'order-1', companyId: listed.companyId, status: 'pending', items: [{ productId: listed.id }] } as Order;
    const linkedRental = { id: 'rental-1', companyId: listed.companyId, productId: listed.id, status: 'requested' } as Rental;
    const products = { list: vi.fn(() => of([listed])), delete: vi.fn(() => of(undefined)) };
    const orders = { list: vi.fn(() => of([linkedOrder])) };
    const rentals = { list: vi.fn(() => of([linkedRental])) };
    await TestBed.configureTestingModule({
      imports: [ManageProductsPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: listed.companyId }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: CategoriesRepository, useValue: { list: () => of([]) } },
        { provide: InventoryItemsRepository, useValue: { list: () => of([]) } },
        { provide: OrdersRepository, useValue: orders },
        { provide: RentalsRepository, useValue: rentals },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ManageProductsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;

    await page.requestDelete(listed);
    expect(page.deleteMessage()).toContain('1 customer order');
    expect(page.deleteMessage()).toContain('1 rental request');
    expect(page.deleteMessage()).toContain('Are you sure you still want to delete it?');
    expect(products.delete).not.toHaveBeenCalled();

    await page.deleteProduct();
    expect(products.delete).toHaveBeenCalledWith(listed.id);
  });

  it('rechecks for a new customer order and asks again before deleting', async () => {
    const draft = product();
    const linkedOrder = { id: 'order-1', companyId: draft.companyId, status: 'pending', items: [{ productId: draft.id }] } as Order;
    const products = { list: vi.fn(() => of([draft])), delete: vi.fn(() => of(undefined)) };
    const orders = { list: vi.fn().mockReturnValueOnce(of([])).mockReturnValue(of([linkedOrder])) };
    const rentals = { list: vi.fn(() => of([])) };
    await TestBed.configureTestingModule({
      imports: [ManageProductsPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: draft.companyId }) } },
        { provide: ProductsRepository, useValue: products },
        { provide: CategoriesRepository, useValue: { list: () => of([]) } },
        { provide: InventoryItemsRepository, useValue: { list: () => of([]) } },
        { provide: OrdersRepository, useValue: orders },
        { provide: RentalsRepository, useValue: rentals },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ManageProductsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;

    await page.requestDelete(draft);
    expect(page.deleteMessage()).toContain('This draft has no customer orders');
    await page.deleteProduct();
    expect(products.delete).not.toHaveBeenCalled();
    expect(page.productToDelete()).toBe(draft);
    expect(page.deleteMessage()).toContain('1 customer order');

    await page.deleteProduct();
    expect(products.delete).toHaveBeenCalledWith(draft.id);
  });
});
