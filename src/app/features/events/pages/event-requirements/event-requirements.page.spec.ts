import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import type { EventRequirement } from '@data/models/event-requirement.model';
import { EventRequirementsPage } from './event-requirements.page';

describe('EventRequirementsPage', () => {
  const repository = { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const item: EventRequirement = { id: 'requirement', createdAt: '', updatedAt: '', eventId: 'event', label: 'Chairs', category: 'furniture', priority: 'medium', status: 'open', quantity: 20, estimatedCost: 100 };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'event' }) } } },
      { provide: EventRequirementsRepository, useValue: repository },
      { provide: ProductsRepository, useValue: { list: () => of([]) } },
      { provide: ServicesRepository, useValue: { list: () => of([]) } },
    ] });
  });
  it('renders empty and error states and filters by the route event id', async () => {
    const fixture = TestBed.createComponent(EventRequirementsPage);
    await Promise.resolve();
    await fixture.whenStable();
    expect(repository.list).toHaveBeenCalledWith({ eventId: 'event' });
    expect(fixture.nativeElement.textContent).toContain('No requirements yet');
    repository.list.mockReturnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.load();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not load');
  });
  it('rejects zero quantity and saves valid requirements', async () => {
    const fixture = TestBed.createComponent(EventRequirementsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.form.patchValue({ label: 'Chairs', quantity: 0 });
    await page.add();
    expect(repository.create).not.toHaveBeenCalled();
    page.form.controls.quantity.setValue(20);
    repository.create.mockReturnValue(of(item));
    await page.add();
    expect(page.estimatedCost()).toBe(100);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ eventId: 'event', status: 'open', quantity: 20 }));
  });
  it('updates completion only after persistence succeeds', async () => {
    repository.list.mockReturnValue(of([item]));
    const fixture = TestBed.createComponent(EventRequirementsPage);
    await fixture.whenStable();
    repository.update.mockReturnValue(of({ ...item, status: 'done' }));
    await fixture.componentInstance.toggleDone(item);
    expect(fixture.componentInstance.completed()).toBe(1);
  });
  it('persists a catalog snapshot and recalculates its estimate when quantity changes', async () => {
    repository.list.mockReturnValue(of([item]));
    repository.update.mockImplementation((_id, changes) => of({ ...item, ...changes }));
    const fixture = TestBed.createComponent(EventRequirementsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.linking.set(item);
    await page.link({ type: 'product', id: 'chair', name: 'Chair', unitPrice: 5, currency: 'JOD', mode: 'buy' });
    expect(page.items()[0].estimatedCost).toBe(100);
    expect(page.items()[0].linkedItem?.name).toBe('Chair');
    page.edit(page.items()[0]);
    page.form.controls.quantity.setValue(30);
    await page.add();
    expect(repository.update).toHaveBeenLastCalledWith('requirement', expect.objectContaining({ quantity: 30, estimatedCost: 150 }));
  });
});
