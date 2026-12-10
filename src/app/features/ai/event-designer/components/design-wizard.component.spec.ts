import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { EventPlan } from '@data/models/event-plan.model';
import { DesignWizardComponent, type DesignRequest } from './design-wizard.component';

const FUTURE_START = '2099-05-10';
const FUTURE_END = '2099-05-12';

const savedEvent = {
  id: 'e1',
  name: 'Lina wedding',
  type: 'graduation',
  attendees: 120,
  startDate: '2099-06-01T10:00:00.000Z',
  endDate: '2099-06-01T18:00:00.000Z',
  budget: { total: 3000, currency: 'JOD', allocations: [] },
} as unknown as EventPlan;

describe('DesignWizardComponent', () => {
  let fixture: ComponentFixture<DesignWizardComponent>;
  let wizard: DesignWizardComponent;
  let submitted: ReturnType<typeof vi.fn<(request: DesignRequest) => void>>;

  function open(events: EventPlan[] = [], preselectedEventId = ''): void {
    fixture = TestBed.createComponent(DesignWizardComponent);
    fixture.componentRef.setInput('events', events);
    fixture.componentRef.setInput('preselectedEventId', preselectedEventId);
    submitted = vi.fn<(request: DesignRequest) => void>();
    fixture.componentInstance.submitted.subscribe((request) => submitted(request));
    wizard = fixture.componentInstance;
    fixture.detectChanges();
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  function fillBasics(): void {
    wizard.basics.patchValue({ attendees: 100, startDate: FUTURE_START, endDate: FUTURE_END });
  }

  function goToStep3(): void {
    fillBasics();
    wizard.onNextClick();
    wizard.place.patchValue({ areaSquareMeters: 250 });
    wizard.onNextClick();
    fixture.detectChanges();
  }

  it('starts on step 1 of 3', () => {
    open();

    expect(text()).toContain('Step 1 of 3 — Basics');
  });

  it('goes to step 2 when the form is submitted in the browser, without reloading the page', () => {
    open();
    fillBasics();
    const form = (fixture.nativeElement as HTMLElement).querySelector('form') as HTMLFormElement;
    const submitEvent = new Event('submit', { cancelable: true });

    form.dispatchEvent(submitEvent);
    fixture.detectChanges();

    expect(submitEvent.defaultPrevented).toBe(true);
    expect(text()).toContain('Step 2 of 3');
  });

  it('does not go on while the basics are wrong, and shows the errors', () => {
    open();
    wizard.basics.patchValue({ attendees: 0, startDate: '2000-01-01', endDate: '2000-01-01' });

    wizard.onNextClick();
    fixture.detectChanges();

    expect(wizard.step()).toBe(1);
    expect(text()).toContain('The minimum is 1.');
    expect(text()).toContain('The date cannot be in the past.');
  });

  it('wants the end date after the start date', () => {
    open();
    wizard.basics.patchValue({ attendees: 10, startDate: FUTURE_END, endDate: FUTURE_START });

    wizard.onNextClick();
    fixture.detectChanges();

    expect(wizard.step()).toBe(1);
    expect(text()).toContain('The end date must be after the start date.');
  });

  it('wants the area or a photo on step 2', () => {
    open();
    fillBasics();
    wizard.onNextClick();

    wizard.onNextClick();
    fixture.detectChanges();

    expect(wizard.step()).toBe(2);
    expect(text()).toContain('Enter the area or choose a photo.');

    wizard.place.patchValue({ photo: new File(['x'], 'room.jpg', { type: 'image/jpeg' }) });
    wizard.onNextClick();
    expect(wizard.step()).toBe(3);
  });

  it('refuses a file that is not a picture, and a picture that is too big', () => {
    open();
    const choose = (file: File) => wizard.onPhotoChange({ target: { files: [file] } } as unknown as Event);

    choose(new File(['x'], 'notes.pdf', { type: 'application/pdf' }));
    expect(wizard.photoError()).toBe('Please choose a picture file.');
    expect(wizard.place.controls.photo.value).toBeNull();

    const bigPicture = new File(['x'], 'huge.jpg', { type: 'image/jpeg' });
    Object.defineProperty(bigPicture, 'size', { value: 11 * 1024 * 1024 });
    choose(bigPicture);
    expect(wizard.photoError()).toContain('too big');

    choose(new File(['x'], 'room.jpg', { type: 'image/jpeg' }));
    expect(wizard.photoError()).toBe('');
    expect(wizard.place.controls.photo.value?.name).toBe('room.jpg');
  });

  it('can go back', () => {
    open();
    fillBasics();
    wizard.onNextClick();

    wizard.onBackClick();

    expect(wizard.step()).toBe(1);
  });

  it('needs a budget on step 3, and sends nothing until it is valid', () => {
    open();
    goToStep3();

    wizard.onNextClick();
    fixture.detectChanges();

    expect(submitted).not.toHaveBeenCalled();
    expect(text()).toContain('This field is required.');
  });

  it('sends everything that was typed at the end', () => {
    open();
    goToStep3();
    wizard.taste.patchValue({ style: 'Rustic', budget: 4000 });

    wizard.onNextClick();

    expect(submitted).toHaveBeenCalledWith({
      eventId: '',
      eventType: 'wedding',
      attendees: 100,
      startDate: FUTURE_START,
      endDate: FUTURE_END,
      areaSquareMeters: 250,
      photo: null,
      style: 'Rustic',
      budget: 4000,
    });
  });

  it('fills the form from an event, and gives a one-day event a return day', () => {
    open([savedEvent]);

    wizard.basics.controls.eventId.setValue('e1');
    wizard.onEventChange();

    expect(wizard.basics.getRawValue()).toMatchObject({ eventType: 'graduation', attendees: 120, startDate: '2099-06-01', endDate: '2099-06-02' });
    expect(wizard.taste.controls.budget.value).toBe(3000);
  });

  it('fills the form from the event of the link', () => {
    open([savedEvent], 'e1');

    expect(wizard.basics.controls.eventId.value).toBe('e1');
    expect(wizard.basics.controls.attendees.value).toBe(120);
  });

  it('ignores a link to an event that does not exist', () => {
    open([savedEvent], 'nope');

    expect(wizard.basics.controls.eventId.value).toBe('');
  });
});
