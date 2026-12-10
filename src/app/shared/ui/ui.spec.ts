// OWNER: Wadea (wadea) — tests of the shared UI kit.
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import {
  ConfirmDialogComponent,
  DataStateComponent,
  DataTableComponent,
  FormFieldComponent,
  PaginationComponent,
  RatingStarsComponent,
  StatusBadgeComponent,
  StepperComponent,
  errorMessage,
  filledStars,
  pageSlice,
  statusTone,
  totalPages,
} from './index';

describe('pure helpers', () => {
  it('pageSlice returns the right items for each page', () => {
    const items = [1, 2, 3, 4, 5];
    expect(pageSlice(items, 1, 2)).toEqual([1, 2]);
    expect(pageSlice(items, 3, 2)).toEqual([5]);
    expect(pageSlice(items, 0, 2)).toEqual([1, 2]); // page below 1 is treated as page 1
  });

  it('totalPages is at least 1', () => {
    expect(totalPages(0, 12)).toBe(1);
    expect(totalPages(25, 12)).toBe(3);
  });

  it('filledStars rounds and stays between 0 and max', () => {
    expect(filledStars(4.4)).toBe(4);
    expect(filledStars(4.6)).toBe(5);
    expect(filledStars(9)).toBe(5);
    expect(filledStars(-2)).toBe(0);
    expect(filledStars(Number.NaN)).toBe(0);
  });

  it('statusTone maps statuses to colours', () => {
    expect(statusTone('Paid')).toBe('good');
    expect(statusTone('pending')).toBe('wait');
    expect(statusTone('cancelled')).toBe('bad');
    expect(statusTone('something-else')).toBe('neutral');
  });

  it('errorMessage explains the standard and shared validators', () => {
    expect(errorMessage(null)).toBe('');
    expect(errorMessage({ required: true })).toContain('required');
    expect(errorMessage({ pastDate: true })).toContain('past');
    expect(errorMessage({ minlength: { requiredLength: 3 } })).toContain('3');
    expect(errorMessage({ dateRange: true })).toContain('after');
  });
});

describe('components', () => {
  it('data-state shows loading, then error, then empty, then the content', async () => {
    @Component({
      imports: [DataStateComponent],
      template: `<app-data-state [loading]="loading()" [error]="error()" [empty]="empty()"><p id="content">DATA</p></app-data-state>`,
    })
    class Host {
      loading = signal(true);
      error = signal('');
      empty = signal(false);
    }
    const fixture = TestBed.createComponent(Host);
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => { fixture.detectChanges(); await fixture.whenStable(); };

    await settle();
    expect(el.querySelector('app-loading-skeleton')).not.toBeNull();
    expect(el.querySelector('#content')).toBeNull();

    fixture.componentInstance.loading.set(false);
    fixture.componentInstance.error.set('Boom');
    await settle();
    expect(el.querySelector('app-error-state')?.textContent).toContain('Boom');

    fixture.componentInstance.error.set('');
    fixture.componentInstance.empty.set(true);
    await settle();
    expect(el.querySelector('app-empty-state')).not.toBeNull();

    fixture.componentInstance.empty.set(false);
    await settle();
    expect(el.querySelector('#content')?.textContent).toBe('DATA');
  });

  it('confirm-dialog is hidden until open and emits confirmed / cancelled', async () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    const events: string[] = [];
    fixture.componentInstance.confirmed.subscribe(() => events.push('confirmed'));
    fixture.componentInstance.cancelled.subscribe(() => events.push('cancelled'));
    const el = fixture.nativeElement as HTMLElement;

    await fixture.whenStable();
    expect(el.querySelector('[role="alertdialog"]')).toBeNull();

    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    const buttons = el.querySelectorAll('button');
    (buttons[1] as HTMLButtonElement).click();
    (buttons[0] as HTMLButtonElement).click();
    expect(events).toEqual(['confirmed', 'cancelled']);
  });

  it('pagination moves between pages and never goes out of range', async () => {
    const fixture = TestBed.createComponent(PaginationComponent);
    fixture.componentRef.setInput('total', 30);
    fixture.componentRef.setInput('pageSize', 12); // 3 pages
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const [prev, next] = Array.from(el.querySelectorAll('button')) as HTMLButtonElement[];

    expect(prev.disabled).toBe(true);
    next.click();
    next.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.page()).toBe(3);
    expect(next.disabled).toBe(true);
    expect(el.textContent).toContain('Page 3 of 3');
  });

  it('pagination renders nothing when everything fits on one page', () => {
    const fixture = TestBed.createComponent(PaginationComponent);
    fixture.componentRef.setInput('total', 5);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });

  it('rating-stars fills the right number of stars', () => {
    const fixture = TestBed.createComponent(RatingStarsComponent);
    fixture.componentRef.setInput('value', 3.6);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.on').length).toBe(4);
  });

  it('status-badge shows the status text', () => {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    fixture.componentRef.setInput('status', 'pending');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('pending');
    expect(fixture.nativeElement.querySelector('.wait')).not.toBeNull();
  });

  it('form-field shows the error only after the control was touched', () => {
    const fixture = TestBed.createComponent(FormFieldComponent);
    const control = new FormControl('', Validators.required);
    fixture.componentRef.setInput('label', 'Name');
    fixture.componentRef.setInput('control', control);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.error')).toBeNull();

    control.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.error')?.textContent).toContain('required');

    control.setValue('Ali');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.error')).toBeNull();
  });

  it('data-table draws one row per item and emits the clicked row', () => {
    const fixture = TestBed.createComponent(DataTableComponent);
    const rows = [{ name: 'A', n: 1 }, { name: 'B', n: 2 }];
    fixture.componentRef.setInput('columns', [{ key: 'name', label: 'Name' }, { key: 'n', label: 'Number' }]);
    fixture.componentRef.setInput('rows', rows);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('tbody tr').length).toBe(2);

    let clicked: unknown;
    fixture.componentInstance.rowClick.subscribe((r) => (clicked = r));
    (el.querySelectorAll('tbody tr')[1] as HTMLElement).click();
    expect(clicked).toEqual(rows[1]);
  });
});

describe('stepper and status icons', () => {
  it('stepper marks done, current and upcoming steps', () => {
    const fixture = TestBed.createComponent(StepperComponent);
    fixture.componentRef.setInput('steps', ['Cart', 'Details', 'Payment', 'Confirm']);
    fixture.componentRef.setInput('current', 3);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('li.done').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('li.current').length).toBe(1);
    expect(fixture.nativeElement.querySelector('li.current').getAttribute('aria-current')).toBe('step');
    expect(fixture.nativeElement.querySelector('li.done .mark').textContent.trim()).toBe('✓');
  });

  it('stepper shows every step as done when current is past the last step', () => {
    const fixture = TestBed.createComponent(StepperComponent);
    fixture.componentRef.setInput('steps', ['Cart', 'Confirm']);
    fixture.componentRef.setInput('current', 3);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('li.done').length).toBe(2);
  });

  it('status-badge shows a check for good and a cross for stopped statuses', () => {
    const good = TestBed.createComponent(StatusBadgeComponent);
    good.componentRef.setInput('status', 'confirmed');
    good.detectChanges();
    expect(good.nativeElement.querySelector('.icon').textContent.trim()).toBe('✓');
    const bad = TestBed.createComponent(StatusBadgeComponent);
    bad.componentRef.setInput('status', 'cancelled');
    bad.detectChanges();
    expect(bad.nativeElement.querySelector('.icon').textContent.trim()).toBe('✕');
  });
});
