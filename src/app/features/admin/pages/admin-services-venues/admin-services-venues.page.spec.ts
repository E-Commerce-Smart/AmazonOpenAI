import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { AdminServicesVenuesPage } from './admin-services-venues.page';

describe('AdminServicesVenuesPage', () => {
  const services = { list: vi.fn() };
  const venues = { list: vi.fn() };
  const catering = { list: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    for (const repository of [services, venues, catering]) repository.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [
      { provide: ServicesRepository, useValue: services }, { provide: VenuesRepository, useValue: venues }, { provide: CateringRepository, useValue: catering },
    ] });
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
});
