import { CateringRepository } from '@data/repositories/catering.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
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
    TestBed.configureTestingModule({ providers: [{ provide: CateringRepository, useValue: { list: () => of([]) } }, { provide: VenuesRepository, useValue: { list: () => of([]) } }, { provide: ServicesRepository, useValue: { list: () => of([]) } }, { provide: CategoriesRepository, useValue: repository }, { provide: ProductsRepository, useValue: products }] });
  });
  it('renders the category table with edit and delete confirmation without reorder actions', async () => {
    repository.list.mockReturnValue(of([category, { ...category, id: 'second', name: 'Tables', sortOrder: 1, isActive: false }]));
    const fixture = TestBed.createComponent(AdminCategoriesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(Array.from(root.querySelectorAll('thead th')).map(cell => cell.textContent?.trim())).toEqual(['Category', 'Type', 'Sort order', 'Status', 'Actions']);
    expect(root.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(root.querySelector('tbody')?.textContent).toContain('كراسي');
    expect(root.querySelector('tbody')?.textContent).toContain('Inactive');
    expect(root.querySelector('[aria-label="Move Chairs up"]')).toBeNull();
    expect(root.querySelector('[aria-label="Move Tables down"]')).toBeNull();
    const dialog = root.querySelector('dialog') as HTMLDialogElement;
    const showModal = vi.fn(() => dialog.setAttribute('open', ''));
    Object.defineProperty(dialog, 'showModal', { value: showModal });
    (root.querySelector('[aria-label="Edit Chairs"]') as HTMLButtonElement).click();
    expect(showModal).toHaveBeenCalledOnce();
    expect(dialog.open).toBe(true);
    expect(fixture.componentInstance.editingId()).toBe(category.id);
    expect(fixture.componentInstance.form.controls.name.value).toBe('Chairs');
    (root.querySelector('[aria-label="Delete Chairs"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.pendingDelete()?.id).toBe(category.id);
    expect(repository.delete).not.toHaveBeenCalled();
  });
  it('opens a fresh category form from the toolbar and keeps validation errors in the dialog', async () => {
    const fixture = TestBed.createComponent(AdminCategoriesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const dialog = root.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBe(false);
    expect(root.querySelector('form')?.closest('dialog')).toBe(dialog);
    Object.defineProperty(dialog, 'showModal', { value: () => dialog.setAttribute('open', '') });
    const page = fixture.componentInstance;
    page.editingId.set('old');
    (root.querySelector('.category-toolbar button') as HTMLButtonElement).click();
    expect(dialog.open).toBe(true);
    expect(page.editingId()).toBe('');
    expect(page.form.controls.name.value).toBe('');
    await page.save();
    expect(dialog.open).toBe(true);
    expect(repository.create).not.toHaveBeenCalled();
    dialog.removeAttribute('open');
    dialog.dispatchEvent(new Event('close'));
    expect(page.editingId()).toBe('');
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
  it('refuses to delete a category used by services', async () => {
    TestBed.overrideProvider(ServicesRepository, { useValue: { list: () => of([{ id: 'service', categoryId: category.id }]) } });
    const fixture = TestBed.createComponent(AdminCategoriesPage); await fixture.whenStable();
    await fixture.componentInstance.askDelete(category);
    expect(fixture.componentInstance.pendingDelete()).toBeNull(); expect(repository.delete).not.toHaveBeenCalled();
    expect(fixture.componentInstance.actionError()).toContain('other listings');
  });

  it('submits the add form with an Arabic slug and saves a linked service group', async () => {
    const fixture = TestBed.createComponent(AdminCategoriesPage); await fixture.whenStable();
    const page = fixture.componentInstance; const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    Object.defineProperty(dialog, 'close', { value: vi.fn() });
    repository.create.mockReturnValue(of(category));
    page.form.patchValue({ name: 'Photography', nameAr: 'تصوير', slug: 'تصوير-فعاليات', type: 'photography' });
    fixture.detectChanges();
    const event = new Event('submit', { bubbles: true, cancelable: true });
    dialog.querySelector('form')!.dispatchEvent(event); await fixture.whenStable();
    expect(event.defaultPrevented).toBe(true);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ type: 'service', serviceKind: 'photography', slug: 'تصوير-فعاليات' }));
    expect(dialog.close).toHaveBeenCalled();
  });
  it('explains invalid slugs and generates a slug from an Arabic name when left empty', async () => {
    const fixture = TestBed.createComponent(AdminCategoriesPage); await fixture.whenStable();
    const page = fixture.componentInstance;
    page.form.patchValue({ name: 'تصوير فعاليات', nameAr: 'تصوير فعاليات', slug: 'bad slug!' });
    await page.save(); expect(repository.create).not.toHaveBeenCalled(); expect(page.actionError()).toContain('hyphens');
    Object.defineProperty(fixture.nativeElement.querySelector('dialog'), 'close', { value: vi.fn() });
    repository.create.mockReturnValue(of(category)); page.form.controls.slug.setValue('');
    await page.save(); expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ slug: 'تصوير-فعاليات' }));
  });});
