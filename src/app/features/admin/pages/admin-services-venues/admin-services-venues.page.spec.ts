import { CompaniesRepository } from '@data/repositories/companies.repository';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { AdminServicesVenuesPage } from './admin-services-venues.page';

describe('AdminServicesVenuesPage', () => {
  const services = { list: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const venues = { list: vi.fn() };
  const catering = { list: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    for (const repository of [services, venues, catering]) repository.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [{ provide: CompaniesRepository, useValue: { list: () => of([]) } },
      { provide: ServicesRepository, useValue: services }, { provide: VenuesRepository, useValue: venues }, { provide: CateringRepository, useValue: catering },
    ] });
  });
  it('renders listing rows and keeps moderation, filters and delete confirmation working', async () => {
    const listing = { id: 'photo', name: 'Event photography', companyId: 'studio', company: { name: 'Studio' }, description: 'Full event coverage', images: [], status: 'published' };
    services.list.mockReturnValue(of([listing]));
    services.update.mockReturnValue(of({ ...listing, status: 'hidden' }));
    const fixture = TestBed.createComponent(AdminServicesVenuesPage);
    await fixture.whenStable();
    const table = fixture.nativeElement.querySelector('table') as HTMLTableElement;
    expect(Array.from(table.querySelectorAll('thead th')).map(cell => cell.textContent?.trim())).toEqual(['Listing', 'Company', 'Status', 'Actions']);
    const row = table.querySelector('tbody tr')!;
    expect(row.textContent).toContain('Event photography');
    expect(row.textContent).toContain('Studio');
    (row.querySelector('[aria-label="Hide Event photography"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(services.update).toHaveBeenCalledWith('photo', { status: 'hidden' });
    (table.querySelector('[aria-label="Delete Event photography"]') as HTMLButtonElement).click();
    expect(fixture.componentInstance.pendingDelete()?.id).toBe('photo');
    expect(services.delete).not.toHaveBeenCalled();
    fixture.componentInstance.status.set('hidden');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No listings found');
  });
  it('loads each tab from its own repository', async () => {
    const fixture = TestBed.createComponent(AdminServicesVenuesPage);
    await fixture.whenStable();
    expect(services.list).toHaveBeenCalledOnce();
    fixture.componentInstance.changeKind('venue');
    await fixture.whenStable();
    expect(venues.list).toHaveBeenCalledOnce();
    fixture.componentInstance.changeKind('catering');
    await fixture.whenStable();
    expect(catering.list).toHaveBeenCalledOnce();
  });
  it('renders empty and failed-load states', async () => {
    const fixture = TestBed.createComponent(AdminServicesVenuesPage);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No listings found');
    services.list.mockReturnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.load();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not load listings');
  });
  it('offers all service groups and filters service subtypes without mixing repositories', async () => {
    services.list.mockReturnValue(of([{ id: 'photo', name: 'Photography', status: 'published', company: { name: 'Studio' }, kind: 'photography' }, { id: 'truck', name: 'Delivery', status: 'published', company: { name: 'Transport' }, kind: 'transport' }]));
    const fixture = TestBed.createComponent(AdminServicesVenuesPage); await fixture.whenStable();
    const page = fixture.componentInstance;
    const labels = Array.from(fixture.nativeElement.querySelectorAll('.filters select:first-of-type option') as NodeListOf<HTMLOptionElement>).map(option => option.textContent);
    expect(labels).toContain('Photography & Media Production Services');
    page.changeKind('photography'); await fixture.whenStable();
    expect(page.kind()).toBe('service'); expect(page.filtered().map(item => item.id)).toEqual(['photo']);
    page.changeKind('transport'); await fixture.whenStable();
    expect(page.filtered().map(item => item.id)).toEqual(['truck']);
    page.changeKind('venue'); await fixture.whenStable(); expect(venues.list).toHaveBeenCalled(); expect(page.serviceType()).toBe('');
  });});
