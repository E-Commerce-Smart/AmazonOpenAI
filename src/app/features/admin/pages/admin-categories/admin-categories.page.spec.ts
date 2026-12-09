import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import type { Category } from '@data/models/category.model';
import { AdminCategoriesPage } from './admin-categories.page';

describe('AdminCategoriesPage', () => {
  const category: Category = { id: 'category', createdAt: '', updatedAt: '', type: 'product', name: 'Chairs', nameAr: 'كراسي', slug: 'chairs', icon: '', sortOrder: 0, isActive: true };
  const repository = { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const products = { list: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.list.mockReturnValue(of([category]));
    products.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [{ provide: CategoriesRepository, useValue: repository }, { provide: ProductsRepository, useValue: products }] });
  });
  it('refuses a duplicate slug before sending data', async () => {
    const fixture = TestBed.createComponent(AdminCategoriesPage);
    await fixture.whenStable();
    fixture.componentInstance.form.patchValue({ name: 'Chairs', nameAr: 'كراسي', slug: 'chairs' });
    await fixture.componentInstance.save();
    expect(repository.create).not.toHaveBeenCalled();
    expect(fixture.componentInstance.actionError()).toContain('unique');
  });
  it('protects categories used by products', async () => {
    const fixture = TestBed.createComponent(AdminCategoriesPage);
    await fixture.whenStable();
    products.list.mockReturnValue(of([{ id: 'product' }]));
    await fixture.componentInstance.askDelete(category);
    expect(repository.delete).not.toHaveBeenCalled();
    expect(fixture.componentInstance.pendingDelete()).toBeNull();
    expect(fixture.componentInstance.actionError()).toContain('used by products');
  });
  it('requires confirmation and rechecks usage before deletion', async () => {
    const fixture = TestBed.createComponent(AdminCategoriesPage);
    await fixture.whenStable();
    await fixture.componentInstance.askDelete(category);
    expect(repository.delete).not.toHaveBeenCalled();
    products.list.mockReturnValue(of([{ id: 'new-product' }]));
    await fixture.componentInstance.remove();
    expect(repository.delete).not.toHaveBeenCalled();
  });
  it('reorders categories with equal sort numbers', async () => {
    const second = { ...category, id: 'second', name: 'Tables' };
    repository.list.mockReturnValue(of([category, second]));
    repository.update.mockReturnValue(of(category));
    const fixture = TestBed.createComponent(AdminCategoriesPage);
    await fixture.whenStable();
    await fixture.componentInstance.move(second, -1);
    expect(repository.update).toHaveBeenCalledWith('category', { sortOrder: 1 });
  });
});
