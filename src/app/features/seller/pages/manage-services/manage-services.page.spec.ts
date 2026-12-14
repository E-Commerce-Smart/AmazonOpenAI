import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { Booking } from '@data/models/booking.model';
import type { CateringOffer } from '@data/models/catering-offer.model';
import type { EventPackage } from '@data/models/event-package.model';
import type { Service } from '@data/models/service.model';
import type { Venue } from '@data/models/venue.model';
import { CateringRepository } from '@data/repositories/catering.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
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

async function setup(initialServices: Service[] = [], offers: {
  venues?: Venue[]; catering?: CateringOffer[]; packages?: EventPackage[]; bookings?: Booking[];
} = {}) {
  let serviceReadback = initialServices[0] ?? service();
  const services = { list: vi.fn(() => of(initialServices)), create: vi.fn(() => of(serviceReadback)), update: vi.fn(() => of(serviceReadback)), get: vi.fn(() => of(serviceReadback)), delete: vi.fn() };
  const venues = { list: vi.fn(() => of(offers.venues ?? [])), create: vi.fn(() => of(venue)), update: vi.fn(() => of(venue)), get: vi.fn(() => of(venue)), delete: vi.fn() };
  const cateringOffers = { list: vi.fn(() => of(offers.catering ?? [])), create: vi.fn(() => of(catering)), update: vi.fn(() => of(catering)), get: vi.fn(() => of(catering)), delete: vi.fn(() => of(undefined)) };
  const packages = { list: vi.fn(() => of(offers.packages ?? [])), create: vi.fn(() => of(eventPackage)), update: vi.fn(() => of(eventPackage)), get: vi.fn(() => of(eventPackage)), delete: vi.fn() };
  const bookings = { list: vi.fn(() => of(offers.bookings ?? [])) };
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
      { provide: BookingsRepository, useValue: bookings },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ManageServicesPage);
  await fixture.whenStable();
  return { fixture, page: fixture.componentInstance, services, venues, cateringOffers, packages, bookings, setServiceReadback: (value: Service) => { serviceReadback = value; } };
}

describe('ManageServicesPage', () => {
  it('shows the package total on selection, quantity and price changes, and row removal', async () => {
    const { fixture, page } = await setup([service()]);
    page.setFilter('packages');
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

  it('restores time and blocked dates and toggles multiple individual calendar days', async () => {
    const original = { ...service(), availability: { ...availability, fromTime: '09:00', toTime: '17:30', blockedDates: ['2027-01-20'] } };
    const { fixture, page, services } = await setup([original]);
    page.openEdit(original);
    fixture.detectChanges();
    const field = fixture.nativeElement.querySelector('app-seller-blocked-dates') as HTMLElement;
    expect(field.querySelector('[aria-label="Remove blocked date 2027-01-20"]')).not.toBeNull();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    expect(form.querySelector<HTMLInputElement>('input[formControlName="fromTime"]')?.value).toBe('09:00');
    expect(form.querySelector<HTMLInputElement>('input[formControlName="toTime"]')?.value).toBe('17:30');
    expect(form.textContent).not.toContain('Scope');
    field.querySelector<HTMLButtonElement>('[aria-label="Next month"]')?.click();
    fixture.detectChanges();
    field.querySelector<HTMLButtonElement>('[aria-label="2027-01-21"]')?.click();
    field.querySelector<HTMLButtonElement>('[aria-label="2027-01-23"]')?.click();
    fixture.detectChanges();
    expect(field.querySelector('[aria-label="2027-01-21"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(field.textContent).toContain('3 blocked days');
    field.querySelector<HTMLButtonElement>('[aria-label="2027-01-20"]')?.click();
    fixture.detectChanges();
    expect(field.querySelector('[aria-label="2027-01-20"]')?.getAttribute('aria-pressed')).toBe('false');
    await page.saveService();
    expect(services.update).toHaveBeenCalledWith('service-1', expect.objectContaining({
      availability: { ...availability, fromTime: '09:00', toTime: '17:30', blockedDates: ['2027-01-21', '2027-01-23'] },
      scope: 'Six hours',
    }));
  });

  it('lists all categories newest first and selects the matching form and repository', async () => {
    const recentVenue = { ...venue, id: 'service-1', createdAt: '2026-12-13T00:00:00.000Z' };
    const { fixture, page, cateringOffers, services } = await setup([service()], {
      venues: [recentVenue], catering: [catering], packages: [eventPackage],
    });
    const root = fixture.nativeElement as HTMLElement;
    const names = () => Array.from(root.querySelectorAll('tbody tr strong'), (cell) => cell.textContent?.trim());
    expect(names()).toEqual([venue.name, 'Event photography', catering.name, eventPackage.name]);
    const filter = root.querySelector<HTMLSelectElement>('#seller-offer-filter')!;
    filter.value = 'venues';
    filter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(names()).toEqual([venue.name]);
    root.querySelector<HTMLButtonElement>('tbody button')?.click();
    fixture.detectChanges();
    expect(page.formType()).toBe('venues');
    expect(page.venueForm.controls.name.value).toBe(venue.name);
    expect(root.querySelector<HTMLSelectElement>('#seller-offer-category')?.value).toBe('venues');
    page.closeForm();

    page.itemToDelete.set(catering);
    page.setFilter('photography');
    await page.deleteItem();
    expect(cateringOffers.delete).toHaveBeenCalledWith(catering.id);
    expect(services.delete).not.toHaveBeenCalled();
    expect(page.catering()).toEqual([]);
  });

  it('blocks deletion and shows why when any offer type has an active booking', async () => {
    const photoService = service();
    const eventCatering = catering;
    const eventVenue = venue;
    const packageOffer = eventPackage;
    const booking = (id: string, kind: Booking['kind'], refId: string, status: Booking['status'] = 'accepted', packageId?: string): Booking => ({
      id, ...timestamps, bookingNo: id, kind, refId, refName: id, companyId: 'company-1', userId: 'customer-1', eventType: 'Wedding', date: '2027-06-01', guests: 20, notes: '', price: { total: 100, currency: 'JOD' }, status, statusHistory: [], ...(packageId ? { packageId } : {}),
    });
    const rows = [
      booking('service-booking', 'service', photoService.id, 'pending'),
      booking('venue-booking', 'venue', eventVenue.id),
      booking('catering-booking', 'catering', eventCatering.id),
      booking('package-booking', 'service', 'service-other', 'accepted', packageOffer.id),
    ];
    const { fixture, page, services, venues, cateringOffers, packages } = await setup([photoService], {
      venues: [eventVenue], catering: [eventCatering], packages: [packageOffer], bookings: rows,
    });
    const offers = [photoService, eventVenue, eventCatering, packageOffer];

    for (const offer of offers) {
      await page.requestDelete(offer);
      expect(page.deleteBlocked()).toBe(true);
      expect(page.deleteMessage()).toContain('cannot be deleted because it has 1 active booking');
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector('[role="alertdialog"]')?.textContent).toContain('Reject or complete');
      await page.deleteItem();
      expect(page.itemToDelete()).toBeNull();
    }

    expect(services.delete).not.toHaveBeenCalled();
    expect(venues.delete).not.toHaveBeenCalled();
    expect(cateringOffers.delete).not.toHaveBeenCalled();
    expect(packages.delete).not.toHaveBeenCalled();
  });

  it('offers the same confirmation for an offer with no active bookings and rechecks before deletion', async () => {
    const photoService = service();
    const { page, services, bookings } = await setup([photoService]);
    bookings.list.mockReturnValueOnce(of([])).mockReturnValue(of([{
      id: 'new-booking', ...timestamps, bookingNo: 'B-1', kind: 'service', refId: photoService.id, refName: photoService.name,
      companyId: photoService.companyId, userId: 'customer-1', eventType: 'Wedding', date: '2027-06-01', guests: 20, notes: '',
      price: { total: 100, currency: 'JOD' }, status: 'accepted', statusHistory: [],
    } as Booking]));

    await page.requestDelete(photoService);
    expect(page.deleteBlocked()).toBe(false);
    expect(page.deleteMessage()).toContain('No active bookings are linked');
    await page.deleteItem();
    expect(services.delete).not.toHaveBeenCalled();
    expect(page.deleteBlocked()).toBe(true);
    expect(page.deleteMessage()).toContain('1 active booking');
  });

  it('validates date and time order and saves a same-day availability window', async () => {
    const { page, services } = await setup();
    page.openCreate();
    page.serviceForm.patchValue({
      name: 'Event organization', description: 'Complete planning and coordination for the event.',
      locations: 'Amman', availableFrom: '2027-02-04', availableTo: '2027-02-04',
      fromTime: '11:00', toTime: '09:00',
    });
    await page.saveService();
    expect(page.serviceForm.hasError('availabilityRange')).toBe(true);
    expect(services.create).not.toHaveBeenCalled();
    page.serviceForm.controls.toTime.setValue('15:30');
    await page.saveService();
    expect(services.create).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'planning', scope: '',
      availability: { from: '2027-02-04', to: '2027-02-04', fromTime: '11:00', toTime: '15:30', blockedDates: [] },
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
    page.setFormCategory('photography');
    page.serviceForm.patchValue({ name: 'Event photography', description: 'Professional event photography for a full celebration.', basePrice: 450, locations: 'Amman' });
    await page.saveService();

    page.setFilter('venues'); page.openCreate();
    page.venueForm.patchValue({ name: 'Grand Hall', description: venue.description, city: 'Amman', address: 'Airport Road', capacityMin: 20, capacityMax: 300, areaSqm: 600, price: 1200, amenities: 'Parking, Sound', bookingTerms: venue.bookingTerms });
    await page.saveVenue();

    page.setFilter('catering'); page.openCreate();
    page.cateringForm.patchValue({ name: 'Premium buffet', description: catering.description, pricePerPerson: 18, minimumGuests: 20, maximumGuests: 300, menu: 'Main course', leadTimeHours: 24 });
    await page.saveCatering();

    page.setFilter('packages'); page.openCreate();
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
