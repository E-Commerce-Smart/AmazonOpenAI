import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import type { Product } from '@data/models/product.model';
import { AdminProductsPage } from './admin-products.page';

describe('AdminProductsPage', () => {
  const repository = { list: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const orders = { list: vi.fn() };
  const rentals = { list: vi.fn() };
  const companies = { list: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.list.mockReturnValue(of([]));
    orders.list.mockReturnValue(of([])); rentals.list.mockReturnValue(of([])); companies.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [{ provide: OrdersRepository, useValue: orders }, { provide: RentalsRepository, useValue: rentals }, { provide: CompaniesRepository, useValue: companies }, { provide: ProductsRepository, useValue: repository }, { provide: CategoriesRepository, useValue: { list: () => of([{ id: 'chairs', name: 'Furniture & Seating' }]) } }] });
  });
  it('renders the five-column table, and keeps details and delete actions attached to the right product', async () => {
    repository.list.mockReturnValue(of([{ id: 'chair', name: 'Event chair', categoryId: 'chairs', company: { name: 'Event Co' }, condition: 'new', location: { city: 'Amman' }, quantity: { total: 40, sold: 2 }, offerType: 'both', salePrice: 0, currency: 'JOD', status: 'published', images: [] }]));
    const fixture = TestBed.createComponent(AdminProductsPage);
    await fixture.whenStable();
    const table: HTMLTableElement = fixture.nativeElement.querySelector('table');
    expect(Array.from(table.querySelectorAll('thead th')).map(cell => cell.textContent?.trim())).toEqual(['Product', 'Category', 'Sale price', 'Status', 'Actions']);
    const row = table.querySelector('tbody tr')!;
    expect(row.textContent).toContain('Furniture & Seating');
    const prices = row.querySelectorAll('.price');
    expect(prices[0].textContent).toContain('0.000');
    expect(prices).toHaveLength(1);
    expect(row.querySelectorAll('td')).toHaveLength(4);
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const showModal = vi.fn(() => dialog.setAttribute('open', ''));
    Object.defineProperty(dialog, 'showModal', { value: showModal });
    (row.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(showModal).toHaveBeenCalledOnce();
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Event chair');
    expect(dialog.textContent).toContain('Furniture & Seating');
    expect(dialog.textContent).toContain('Quantity');
    expect(dialog.textContent).toContain('Daily rent');
    expect(table.querySelectorAll('tbody tr')).toHaveLength(1);
    dialog.removeAttribute('open');
    dialog.dispatchEvent(new Event('close'));
    await fixture.whenStable();
    expect(fixture.componentInstance.selected()).toBeNull();
    Object.defineProperty(fixture.nativeElement.querySelector('.delete-product-dialog'), 'showModal', { value: vi.fn() });
    const deleteButton = row.querySelector('[aria-label="Delete Event chair"]') as HTMLButtonElement;
    deleteButton.click();
    expect(fixture.componentInstance.pendingDelete()?.id).toBe('chair');
    expect(repository.delete).not.toHaveBeenCalled();
    fixture.componentInstance.search.set('no match');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No products found');
  });
  it('offers unique named dropdown choices and combines company and category filters', async () => {
    repository.list.mockReturnValue(of([
      { id: 'a', name: 'Chair A', companyId: 'co1', company: { name: 'Event Co' }, categoryId: 'chairs', status: 'published' },
      { id: 'b', name: 'Chair B', companyId: 'co2', company: { name: 'Party Co' }, categoryId: 'chairs', status: 'published' },
      { id: 'c', name: 'Light', companyId: 'co1', company: { name: 'Event Co' }, categoryId: 'lights', status: 'hidden' },
    ]));
    const fixture = TestBed.createComponent(AdminProductsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    const selects = fixture.nativeElement.querySelectorAll('.filters select') as NodeListOf<HTMLSelectElement>;
    expect(selects).toHaveLength(3);
    expect(Array.from(selects[0].options).map(option => option.text)).toEqual(['All companies', 'Event Co', 'Party Co']);
    expect(Array.from(selects[1].options).map(option => option.text)).toEqual(['All categories', 'Furniture & Seating', 'lights']);
    page.page.set(3);
    selects[0].value = 'co1';
    selects[0].dispatchEvent(new Event('change'));
    expect(page.page()).toBe(1);
    expect(page.filtered().map(item => item.id)).toEqual(['a', 'c']);
    selects[1].value = 'chairs';
    selects[1].dispatchEvent(new Event('change'));
    expect(page.filtered().map(item => item.id)).toEqual(['a']);
    selects[0].value = '';
    selects[0].dispatchEvent(new Event('change'));
    expect(page.filtered().map(item => item.id)).toEqual(['a', 'b']);
  });
  it('shows empty and failing-load states', async () => {
    const fixture = TestBed.createComponent(AdminProductsPage);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No products found');
    repository.list.mockReturnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.load();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not load products');
  });
  it('persists moderation and keeps records when deletion fails', async () => {
    const fixture = TestBed.createComponent(AdminProductsPage);
    await fixture.whenStable();
    const product = { id: 'product', name: 'Chair', companyId: 'company', categoryId: 'chairs', status: 'published' } as Product;
    const page = fixture.componentInstance;
    page.items.set([product]);
    repository.update.mockReturnValue(of({ ...product, status: 'hidden' }));
    await page.setStatus(product, 'hidden');
    expect(page.items()[0].status).toBe('hidden');
    page.pendingDelete.set(product);
    expect(repository.delete).not.toHaveBeenCalled();
    repository.delete.mockReturnValue(throwError(() => new Error('offline')));
    await page.remove();
    expect(page.items()).toHaveLength(1);
    expect(page.actionError()).toContain('Could not delete');
  });
  it('blocks deletion of a product linked to an order, including cancelled history', async () => {
    const fixture = TestBed.createComponent(AdminProductsPage); await fixture.whenStable();
    const product = { id: 'product', name: 'Chair' } as Product;
    fixture.componentInstance.items.set([product]); fixture.componentInstance.pendingDelete.set(product);
    orders.list.mockReturnValue(of([{ status: 'cancelled', items: [{ productId: 'product' }] }]));
    await fixture.componentInstance.remove();
    expect(repository.delete).not.toHaveBeenCalled();
    expect(fixture.componentInstance.actionError()).toContain('linked to orders');
  });
  it('fails closed if the order usage check cannot load', async () => {
    const fixture = TestBed.createComponent(AdminProductsPage); await fixture.whenStable();
    fixture.componentInstance.pendingDelete.set({ id: 'product' } as Product);
    orders.list.mockReturnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.remove(); expect(repository.delete).not.toHaveBeenCalled();
  });
  it('persists send for review once and reports success', async () => {
    const product = { id: 'product', name: 'Chair', status: 'published' } as Product;
    const fixture = TestBed.createComponent(AdminProductsPage); await fixture.whenStable();
    const page = fixture.componentInstance; page.items.set([product]);
    repository.update.mockReturnValue(of({ ...product, status: 'pending-review' }));
    await page.setStatus(product, 'pending-review'); await page.setStatus(page.items()[0], 'pending-review');
    expect(repository.update).toHaveBeenCalledTimes(1); expect(page.items()[0].status).toBe('pending-review');
    expect(page.actionMessage()).toContain('sent for review');
  });
  it('includes companies that have no products in the company filter', async () => {
    companies.list.mockReturnValue(of([{ id: 'empty-company', name: 'New Company' }]));
    const fixture = TestBed.createComponent(AdminProductsPage); await fixture.whenStable();
    expect(fixture.componentInstance.companyOptions()).toContainEqual({ id: 'empty-company', name: 'New Company' });
  });


  it('shows tracking only inside the delete popup and prevents confirming linked deletion', async () => {
    const product = { id: 'tracked', name: 'Event chair', company: { name: 'Company' }, status: 'published', images: [] } as unknown as Product;
    repository.list.mockReturnValue(of([product]));
    orders.list.mockReturnValue(of([{ id: 'order', orderNo: 'ORD-1', status: 'shipped', items: [{ productId: 'tracked' }] }]));
    const fixture = TestBed.createComponent(AdminProductsPage); await fixture.whenStable(); const page = fixture.componentInstance;
    const root = fixture.nativeElement as HTMLElement; expect(root.querySelector('tbody')?.textContent).not.toContain('In progress');
    const deleteButton = root.querySelector('[aria-label="Delete Event chair"]') as HTMLButtonElement;
    expect(deleteButton.disabled).toBe(false);
    const dialog = root.querySelector('.delete-product-dialog') as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', { value: vi.fn(() => dialog.setAttribute('open', '')) });
    await page.requestDelete(product); fixture.detectChanges();
    expect(dialog.open).toBe(true); expect(dialog.textContent).toContain('Cannot delete product');
    expect(dialog.textContent).toContain('ORD-1'); expect(dialog.textContent).toContain('In progress');
    expect((dialog.querySelector('.delete-actions .danger-outline') as HTMLButtonElement).disabled).toBe(true);
    await page.remove(); expect(repository.delete).not.toHaveBeenCalled(); expect(page.pendingDelete()?.id).toBe('tracked');
  });
  it('blocks confirmation in the popup when checking transactions fails', async () => {
    const fixture = TestBed.createComponent(AdminProductsPage); await fixture.whenStable();
    const dialog = fixture.nativeElement.querySelector('.delete-product-dialog') as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', { value: vi.fn() });
    orders.list.mockReturnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.requestDelete({ id: 'product', name: 'Chair' } as Product); fixture.detectChanges();
    expect(dialog.textContent).toContain('Deletion is blocked');
    expect((dialog.querySelector('.delete-actions .danger-outline') as HTMLButtonElement).disabled).toBe(true);
    expect(repository.delete).not.toHaveBeenCalled();
  });
  it('rechecks links at confirmation even when the popup initially allowed deletion', async () => {
    const fixture = TestBed.createComponent(AdminProductsPage); await fixture.whenStable(); const page = fixture.componentInstance;
    const dialog = fixture.nativeElement.querySelector('.delete-product-dialog') as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', { value: vi.fn() });
    await page.requestDelete({ id: 'product', name: 'Chair' } as Product); fixture.detectChanges();
    expect((dialog.querySelector('.delete-actions .danger-outline') as HTMLButtonElement).disabled).toBe(false);
    rentals.list.mockReturnValue(of([{ id: 'rental', productId: 'product', rentalNo: 'RENT-1', status: 'active' }]));
    await page.remove(); fixture.detectChanges();
    expect(repository.delete).not.toHaveBeenCalled(); expect(dialog.textContent).toContain('RENT-1');
    expect((dialog.querySelector('.delete-actions .danger-outline') as HTMLButtonElement).disabled).toBe(true);
  });


});
