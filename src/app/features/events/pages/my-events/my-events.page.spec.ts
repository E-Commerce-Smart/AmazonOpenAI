import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { EventsRepository } from '@data/repositories/events.repository';
import type { EventPlan } from '@data/models/event-plan.model';
import { MyEventsPage } from './my-events.page';
import { createEventPayload } from '../create-event/create-event.logic';

function sampleEvent(): EventPlan {
  return {
    ...createEventPayload({ name: 'Conference', type: 'conference', date: '2027-01-20', venueName: 'Hall', address: 'Street', city: 'Amman', attendees: 10, budget: 100, description: 'Team conference', venuePhotoUrl: '' }, { id: 'owner', email: 'owner@example.com' }),
    id: 'event', createdAt: '', updatedAt: '',
  };
}

describe('MyEventsPage', () => {
  const repository = { list: vi.fn(), update: vi.fn(), delete: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { profile: () => ({ id: 'owner' }) } },
      { provide: EventsRepository, useValue: repository },
    ] });
  });

  it('loads only the current user events and renders the empty create action', async () => {
    const fixture = TestBed.createComponent(MyEventsPage);
    await fixture.whenStable();
    expect(repository.list).toHaveBeenCalledWith({ userId: 'owner' });
    expect(fixture.nativeElement.textContent).toContain('Create your first event');
  });

  it('shows a Details link and opens the edit form in a dialog', async () => {
    const event = sampleEvent();
    repository.list.mockReturnValue(of([event]));
    const fixture = TestBed.createComponent(MyEventsPage);
    await fixture.whenStable();
    fixture.componentInstance.events.set([event]);
    fixture.componentInstance.isLoading.set(false);
    fixture.detectChanges();
    const detailsLink = fixture.nativeElement.querySelector('.event-card a.button-primary') as HTMLAnchorElement;
    expect(detailsLink.textContent).toContain('Details');
    expect(detailsLink.getAttribute('href')).toBe('/events/event');
    fixture.nativeElement.querySelector('.event-card button')?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Basic information');
  });

  it('shows category counts and combines tabs with filters', async () => {
    const upcoming = { ...sampleEvent(), id: 'new', status: 'planning' as const, createdAt: '2026-12-10T00:00:00Z' };
    const completed = { ...sampleEvent(), id: 'old', status: 'completed' as const, type: 'wedding' as const, createdAt: '2026-12-01T00:00:00Z' };
    repository.list.mockReturnValue(of([completed, upcoming]));
    const fixture = TestBed.createComponent(MyEventsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    expect(page.countFor('all')).toBe(2);
    expect(page.countFor('completed')).toBe(1);
    expect(page.filtered().map(event => event.id)).toEqual(['new', 'old']);
    page.changeCategory('completed');
    expect(page.filtered().map(event => event.id)).toEqual(['old']);
    page.typeDraft.set('conference');
    page.applyFilters();
    expect(page.filtered()).toHaveLength(0);
  });

  it('renders loading and errors, and retries', async () => {
    const pending = new Subject<EventPlan[]>();
    repository.list.mockReturnValue(pending);
    const fixture = TestBed.createComponent(MyEventsPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-loading-skeleton')).not.toBeNull();
    pending.error(new Error('offline'));
    await Promise.resolve();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not load');
    repository.list.mockReturnValue(of([]));
    await fixture.componentInstance.load();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('app-empty-state')).not.toBeNull();
  });

  it('validates edits and preserves existing location and budget data', async () => {
    const event = sampleEvent();
    repository.list.mockReturnValue(of([event]));
    repository.update.mockReturnValue(of(event));
    const fixture = TestBed.createComponent(MyEventsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.edit(event);
    page.form.controls.attendees.setValue(0);
    await page.save();
    expect(repository.update).not.toHaveBeenCalled();
    page.form.controls.attendees.setValue(20);
    await page.save();
    expect(repository.update).toHaveBeenCalledWith('event', expect.objectContaining({ attendees: 20, location: event.location, budget: event.budget }));
  });

  it('does not delete until confirmation and retains records when deletion fails', async () => {
    const event = sampleEvent();
    repository.list.mockReturnValue(of([event]));
    repository.delete.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(MyEventsPage);
    await fixture.whenStable();
    fixture.componentInstance.pendingDelete.set(event);
    expect(repository.delete).not.toHaveBeenCalled();
    await fixture.componentInstance.remove();
    expect(fixture.componentInstance.events()).toHaveLength(1);
    expect(fixture.componentInstance.actionError()).toContain('Could not delete');
  });
});
