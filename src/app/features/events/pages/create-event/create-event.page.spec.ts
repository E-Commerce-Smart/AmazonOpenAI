import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { EventsRepository } from '@data/repositories/events.repository';
import type { EventPlan } from '@data/models/event-plan.model';
import { CreateEventPage } from './create-event.page';

describe('CreateEventPage', () => {
  const repository = { create: vi.fn() };
  const profile = vi.fn();
  beforeEach(() => {
    vi.resetAllMocks();
    profile.mockReturnValue({ id: 'owner', email: 'owner@example.com' });
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: AuthService, useValue: { profile } }, { provide: EventsRepository, useValue: repository },
    ] });
  });
  function fillForm(page: CreateEventPage): void {
    page.form.setValue({ name: 'Conference', type: 'conference', date: '2099-01-01', venueName: 'Hall', address: 'Main street', city: 'Amman', attendees: 50, budget: 1000, description: 'Team conference', venuePhotoUrl: '' });
  }
  it('shows the event form in clear sections with planning summaries', () => {
    const fixture = TestBed.createComponent(CreateEventPage);
    fixture.detectChanges();
    const pageText = fixture.nativeElement.textContent;
    expect(pageText).toContain('What are you celebrating?');
    expect(pageText).toContain('Event details');
    expect(pageText).toContain('Guests & budget');
    expect(pageText).toContain('A few more details');
    expect(pageText).toContain('Your starting budget');
  });
  it('rejects past dates, zero attendees, negative budget and blank names', async () => {
    const fixture = TestBed.createComponent(CreateEventPage);
    const page = fixture.componentInstance;
    fillForm(page);
    page.form.controls.date.setValue('2000-01-01');
    page.form.controls.attendees.setValue(0);
    page.form.controls.budget.setValue(-1);
    page.form.controls.name.setValue('   ');
    await page.save();
    expect(repository.create).not.toHaveBeenCalled();
    expect(page.form.controls.date.hasError('pastDate')).toBe(true);
    expect(page.form.controls.attendees.invalid).toBe(true);
    expect(page.form.controls.budget.invalid).toBe(true);
    expect(page.form.controls.name.invalid).toBe(true);
  });
  it('creates for the current user, prevents duplicate submits and opens details', async () => {
    const fixture = TestBed.createComponent(CreateEventPage);
    const page = fixture.componentInstance;
    fillForm(page);
    const pending = new Subject<EventPlan>();
    repository.create.mockReturnValue(pending);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const saving = page.save();
    await page.save();
    expect(repository.create).toHaveBeenCalledTimes(1);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'owner', status: 'planning', attendees: 50 }));
    const payload = repository.create.mock.calls[0][0];
    pending.next({ ...payload, id: 'event', createdAt: '', updatedAt: '' });
    pending.complete();
    await saving;
    expect(navigate).toHaveBeenCalledWith('/events/event');
    expect(page.isSaving()).toBe(false);
  });
  it('shows an error on failed save and permits a retry', async () => {
    const fixture = TestBed.createComponent(CreateEventPage);
    const page = fixture.componentInstance;
    fillForm(page);
    repository.create.mockReturnValue(throwError(() => new Error('offline')));
    await page.save();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('We could not create the event');
    expect(page.isSaving()).toBe(false);
    repository.create.mockReturnValue(of({ id: 'event' }));
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await page.save();
    expect(page.saveError()).toBe('');
  });
});
