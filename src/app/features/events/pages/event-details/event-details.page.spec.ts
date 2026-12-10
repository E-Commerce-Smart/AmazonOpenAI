import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { EventsRepository } from '@data/repositories/events.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { createEventPayload } from '../create-event/create-event.logic';
import { EventDetailsPage } from './event-details.page';

describe('EventDetailsPage', () => {
  const event = { ...createEventPayload({ name: 'Conference', type: 'conference', date: '2027-01-20', venueName: 'Hall', address: 'Street', city: 'Amman', attendees: 10, budget: 100, description: 'Team conference', venuePhotoUrl: '' }, { id: 'owner', email: 'owner@example.com' }), id: 'event', createdAt: '', updatedAt: '' };
  const repository = { get: vi.fn(), update: vi.fn() };
  const linkedRepository = { list: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.get.mockReturnValue(of(event));
    linkedRepository.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'event' }) } } },
      { provide: EventsRepository, useValue: repository },
      ...[EventRequirementsRepository, BookingsRepository, RentalsRepository, OrdersRepository].map(provide => ({ provide, useValue: linkedRepository })),
    ] });
  });
  it('loads linked records by event id and displays empty sections', async () => {
    const fixture = TestBed.createComponent(EventDetailsPage);
    await Promise.resolve();
    await fixture.whenStable();
    expect(linkedRepository.list).toHaveBeenCalledWith({ eventId: 'event' });
    expect(fixture.nativeElement.textContent).toContain('No bookings yet');
    expect(fixture.nativeElement.textContent).toContain('Event information');
    expect(fixture.nativeElement.textContent).toContain('Requirements');
    expect(fixture.nativeElement.textContent).toContain('Schedule');
    expect(fixture.nativeElement.querySelector('.linked-grid')).not.toBeNull();
  });
  it('rejects a reversed time range and persists valid schedule additions', async () => {
    const fixture = TestBed.createComponent(EventDetailsPage);
    await Promise.resolve();
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.scheduleForm.setValue({ title: 'Welcome', start: '11:00', end: '10:00' });
    await page.addSession();
    expect(repository.update).not.toHaveBeenCalled();
    page.scheduleForm.controls.end.setValue('12:00');
    repository.update.mockReturnValue(of(event));
    await page.addSession();
    expect(repository.update).toHaveBeenCalledWith('event', { schedule: [expect.objectContaining({ title: 'Welcome', start: '11:00', end: '12:00' })] });
  });
  it('shows load failures without rendering stale event data', async () => {
    repository.get.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(EventDetailsPage);
    await Promise.resolve();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not load');
  });
});
