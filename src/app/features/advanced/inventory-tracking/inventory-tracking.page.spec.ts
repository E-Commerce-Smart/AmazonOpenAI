import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { InventoryItem } from '@data/models/inventory-item.model';
import { InventoryItemsRepository } from '@data/repositories/inventory-items.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { InventoryTrackingPage } from './inventory-tracking.page';

const unit: InventoryItem = { id: 'unit-1', createdAt: '2026-12-10T00:00:00.000Z', updatedAt: '2026-12-10T00:00:00.000Z', companyId: 'company-1', productId: 'product-1', code: 'PRD-PRODUCT1-001', location: 'Main warehouse', condition: 'new', status: 'available', history: [] };

describe('InventoryTrackingPage', () => {
  it('opens the QR preview and closes it when the backdrop is clicked', async () => {
    TestBed.configureTestingModule({
      imports: [InventoryTrackingPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ companyId: 'company-1' }) } },
        { provide: InventoryItemsRepository, useValue: { list: () => of([unit]) } },
        { provide: ProductsRepository, useValue: { list: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(InventoryTrackingPage);
    await fixture.whenStable();
    const dialog = fixture.nativeElement.querySelector('.unit-dialog') as HTMLDialogElement;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
    await fixture.componentInstance.openUnit(unit);
    fixture.detectChanges();
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain(unit.code);
    dialog.querySelector<HTMLElement>('.unit-dialog-content')?.click();
    expect(dialog.open).toBe(true);
    dialog.click();
    expect(fixture.componentInstance.selectedItem()).toBeNull();
    expect(dialog.open).toBe(false);
  });

  it('validates, creates tracked units, and reads them back', async () => {
    const inventory = { list: vi.fn(() => of([])), create: vi.fn(() => of(unit)), get: vi.fn(() => of(unit)), update: vi.fn() };
    await TestBed.configureTestingModule({ imports: [InventoryTrackingPage], providers: [provideRouter([]), { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ id: 'seller-1', companyId: 'company-1' }) } }, { provide: InventoryItemsRepository, useValue: inventory }, { provide: ProductsRepository, useValue: { list: vi.fn(() => of([{ id: 'product-1', name: 'Event chair' }])) } }] }).compileComponents();
    const fixture = TestBed.createComponent(InventoryTrackingPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;

    await page.addUnits();
    expect(page.actionError()).toContain('required field');
    page.addForm.patchValue({ productId: 'product-1', count: 1, location: 'Main warehouse', condition: 'new' });
    await page.addUnits();
    expect(inventory.create).toHaveBeenCalledOnce();
    expect(inventory.get).toHaveBeenCalledWith('unit-1');
    expect(page.items()[0].code).toBe(unit.code);
    expect(page.message()).toContain('1 unique unit');
  });
});
