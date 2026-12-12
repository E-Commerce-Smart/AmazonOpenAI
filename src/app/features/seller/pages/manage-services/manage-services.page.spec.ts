import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { CateringOffer } from '@data/models/catering-offer.model';
import type { EventPackage } from '@data/models/event-package.model';
import type { Service } from '@data/models/service.model';
import type { Venue } from '@data/models/venue.model';
import { CateringRepository } from '@data/repositories/catering.repository';
import { PackagesRepository } from '@data/repositories/packages.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { ManageServicesPage } from './manage-services.page';

const timestamps = { createdAt: '2026-12-10T00:00:00.000Z', updatedAt: '2026-12-10T00:00:00.000Z' };
const company = { name: 'Test company', logoUrl: '' };
const availability = { from: '2026-12-10', to: '2027-12-10', blockedDates: [] };

function service(name = 'Event photography'): Service {
  return { id: 'service-1', ...timestamps, companyId: 'company-1', company, categoryId: 'service-general', kind: 'photography', name, description: 'Professional event photography for a full celebration.', images: [], pricing: { model: 'fixed', basePrice: 450, currency: 'JOD' }, packages: [], scope: 'Six hours', coveredLocations: ['Amman'], availability, rating: { average: 0, count: 0 }, status: 'draft' };
}

const venue: Venue = { id: 'venue-1', ...timestamps, companyId: 'company-1', company, name: 'Grand Hall', description: 'A fully equipped event venue for weddings and conferences.', images: [], location: { city: 'Amman', address: 'Airport Road' }, capacity: { min: 20, max: 300 }, areaSqm: 600, eventTypes: ['event'], amenities: ['Parking', 'Sound'], includedEquipment: [], pricing: { model: 'per-day', price: 1200, currency: 'JOD' }, bookingTerms: 'A deposit is required to confirm the booking.', availability, rating: { average: 0, count: 0 }, status: 'draft' };
const catering: CateringOffer = { id: 'catering-1', ...timestamps, companyId: 'company-1', company, categoryId: 'catering-general', kind: 'buffet', name: 'Premium buffet', description: 'A complete buffet service suitable for weddings and company events.', images: [], menu: [{ name: 'Main course', description: '', dietaryTags: [] }], pricePerPerson: 18, minimumOrderGuests: 20, maxGuests: 300, leadTimeHours: 24, packages: [], availability, rating: { average: 0, count: 0 }, status: 'draft' };
const eventPackage: EventPackage = { id: 'package-1', ...timestamps, companyId: 'company-1', company, name: 'Wedding essentials', description: 'A coordinated package for a complete and elegant wedding celebration.', eventType: 'Wedding', guestRange: { min: 20, max: 200 }, items: [{ itemType: 'service', itemId: 'service-1', name: 'Event photography', quantity: 1, unitPrice: 450 }], totalPrice: 450, currency: 'JOD', isAiGenerated: false, status: 'draft' };

async function setup(initialServices: Service[] = []) {
  let serviceReadback = initialServices[0] ?? service();
  const services = { list: vi.fn(() => of(initialServices)), create: vi.fn(() => of(serviceReadback)), update: vi.fn(() => of(serviceReadback)), get: vi.fn(() => of(serviceReadback)), delete: vi.fn() };
  const venues = { list: vi.fn(() => of([])), create: vi.fn(() => of(venue)), update: vi.fn(() => of(venue)), get: vi.fn(() => of(venue)), delete: vi.fn() };
  const cateringOffers = { list: vi.fn(() => of([])), create: vi.fn(() => of(catering)), update: vi.fn(() => of(catering)), get: vi.fn(() => of(catering)), delete: vi.fn() };
  const packages = { list: vi.fn(() => of([])), create: vi.fn(() => of(eventPackage)), update: vi.fn(() => of(eventPackage)), get: vi.fn(() => of(eventPackage)), delete: vi.fn() };
  await TestBed.configureTestingModule({
    imports: [ManageServicesPage],
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ id: 'seller-1', companyId: 'company-1', displayName: 'Test company', avatarUrl: '' }) } },
      { provide: ServicesRepository, useValue: services },
      { provide: VenuesRepository, useValue: venues },
      { provide: CateringRepository, useValue: cateringOffers },
      { provide: PackagesRepository, useValue: packages },
      { provide: ProductsRepository, useValue: { list: vi.fn(() => of([])) } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ManageServicesPage);
  await fixture.whenStable();
  return { fixture, page: fixture.componentInstance, services, venues, cateringOffers, packages, setServiceReadback: (value: Service) => { serviceReadback = value; } };
}

describe('ManageServicesPage', () => {
  it('shows the package total on selection, quantity and price changes, and row removal', async () => {
    const { fixture, page } = await setup([service()]);
    page.changeTab('packages');
    page.openCreate();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.package-total strong')?.textContent).toContain('0.000');
    page.addPackageItem();
    fixture.detectChanges();
    const item = root.querySelector('select[aria-label="Included item"]') as HTMLSelectElement;
    item.value = 'service:service-1';
    item.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.querySelector('.package-total strong')?.textContent).toContain('450.000');
    const quantity = root.querySelector('input[aria-label="Quantity"]') as HTMLInputElement;
    const price = root.querySelector('input[aria-label="Unit price"]') as HTMLInputElement;
    quantity.value = '2';
    quantity.dispatchEvent(new Event('input'));
    price.value = '25';
    price.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelector('.package-total strong')?.textContent).toContain('50.000');
    root.querySelector<HTMLButtonElement>('.package-row .form-remove')?.click();
    fixture.detectChanges();
    expect(root.querySelector('.package-total strong')?.textContent).toContain('0.000');
  });

  it('loads existing blocked dates, adds a selected date, and removes an existing date', async () => {
    const original = { ...service(), availability: { ...availability, blockedDates: ['2027-01-20'] } };
    const { fixture, page, services } = await setup([original]);
    page.openEdit(original);
    fixture.detectChanges();
    const field = fixture.nativeElement.querySelector('app-seller-blocked-dates') as HTMLElement;
    expect(field.textContent).toContain('2027-01-20');
    const picker = field.querySelector('input[type=date]') as HTMLInputElement;
    picker.value = '2027-01-21';
    picker.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    field.querySelector('button')?.click();
    fixture.detectChanges();
    field.querySelector<HTMLButtonElement>('[aria-label="Remove blocked date 2027-01-20"]')?.click();
    await page.saveService();
    expect(services.update).toHaveBeenCalledWith('service-1', expect.objectContaining({
      availability: { ...availability, blockedDates: ['2027-01-21'] },
    }));
  });

  it('shows a clear validation error instead of silently ignoring save', async () => {
    const { page, services } = await setup();
    page.openCreate();
    await page.saveService();
    expect(services.create).not.toHaveBeenCalled();
    expect(page.saveError()).toContain('required field');
  });

  it('creates and reads back services, venues, catering offers, and packages', async () => {
    const { page, services, venues, cateringOffers, packages } = await setup();

    page.openCreate();
    page.serviceForm.patchValue({ name: 'Event photography', description: 'Professional event photography for a full celebration.', kind: 'photography', basePrice: 450, scope: 'Six hours', locations: 'Amman' });
    await page.saveService();

    page.changeTab('venues'); page.openCreate();
    page.venueForm.patchValue({ name: 'Grand Hall', description: venue.description, city: 'Amman', address: 'Airport Road', capacityMin: 20, capacityMax: 300, areaSqm: 600, price: 1200, amenities: 'Parking, Sound', bookingTerms: venue.bookingTerms });
    await page.saveVenue();

    page.changeTab('catering'); page.openCreate();
    page.cateringForm.patchValue({ name: 'Premium buffet', description: catering.description, pricePerPerson: 18, minimumGuests: 20, maximumGuests: 300, menu: 'Main course', leadTimeHours: 24 });
    await page.saveCatering();

    page.changeTab('packages'); page.openCreate();
    page.packageForm.patchValue({ name: 'Wedding essentials', description: eventPackage.description, eventType: 'Wedding', guestMin: 20, guestMax: 200 });
    page.addPackageItem();
    page.packageItems.at(0).controls.optionKey.setValue('service:service-1');
    page.applyPackageOption(0);
    await page.savePackage();

    for (const repository of [services, venues, cateringOffers, packages]) {
      expect(repository.create).toHaveBeenCalledOnce();
      expect(repository.get).toHaveBeenCalledOnce();
    }
    expect(page.packages()[0].id).toBe('package-1');
    expect(packages.create).toHaveBeenCalledWith(expect.objectContaining({ totalPrice: 450 }));
  });

  it('updates a service, reads it back, and displays the saved values', async () => {
    const original = service();
    const { page, services, setServiceReadback } = await setup([original]);
    const updated = service('Updated photography service');
    setServiceReadback(updated);
    page.openEdit(original);
    page.serviceForm.controls.name.setValue(updated.name);
    await page.saveService();
    expect(services.update).toHaveBeenCalledWith('service-1', expect.objectContaining({ name: updated.name }));
    expect(services.get).toHaveBeenCalledWith('service-1');
    expect(page.services()[0].name).toBe(updated.name);
  });
});
