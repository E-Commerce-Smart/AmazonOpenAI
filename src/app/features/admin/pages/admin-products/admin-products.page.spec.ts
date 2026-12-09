import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProductsRepository } from '@data/repositories/products.repository';
import type { Product } from '@data/models/product.model';
import { AdminProductsPage } from './admin-products.page';

describe('AdminProductsPage', () => {
  const repository = { list: vi.fn(), update: vi.fn(), delete: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [{ provide: ProductsRepository, useValue: repository }] });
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
});
