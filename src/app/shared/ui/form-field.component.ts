// OWNER: Wadea (wadea) — shared UI kit. A label + your input + the validation message, all in one.
//
//   <app-form-field label="Email" [control]="form.controls.email">
//     <input type="email" [formControl]="form.controls.email" />
//   </app-form-field>
//
// The message appears after the user touched the field. It understands the standard Angular errors and the
// ones from @core/validation (futureDate, dateRange, quantity, phone...).
import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import type { AbstractControl, ValidationErrors } from '@angular/forms';
import { EMPTY, map, switchMap } from 'rxjs';

/** Turn the first validation error into a sentence for the user. */
export function errorMessage(errors: ValidationErrors | null): string {
  if (!errors) return '';
  if (errors['required']) return 'This field is required.';
  if (errors['email']) return 'Enter a valid email address.';
  if (errors['minlength']) return `Enter at least ${errors['minlength'].requiredLength} characters.`;
  if (errors['maxlength']) return `Enter at most ${errors['maxlength'].requiredLength} characters.`;
  if (errors['min']) return `The minimum is ${errors['min'].min}.`;
  if (errors['max']) return `The maximum is ${errors['max'].max}.`;
  if (errors['pastDate']) return 'The date cannot be in the past.';
  if (errors['date']) return 'Enter a valid date.';
  if (errors['dateRange']) return 'The end date must be after the start date.';
  if (errors['integer']) return 'Enter a whole number.';
  if (errors['phone']) return 'Enter a valid phone number.';
  if (errors['pattern']) return 'The format is not valid.';
  return 'This value is not valid.';
}

@Component({
  selector: 'app-form-field',
  template: `
    <label class="field">
      <span class="label">{{ label() }}@if (required()) { <span aria-hidden="true"> *</span> }</span>
      <ng-content />
    </label>
    @if (hint() && !message()) { <small class="hint">{{ hint() }}</small> }
    @if (message()) { <small class="error" role="alert">{{ message() }}</small> }
  `,
  styles: `
    :host { display: block; margin-block-end: var(--space-3); }
    .field { display: grid; gap: var(--space-1); }
    .label { font-weight: 700; color: var(--c-heading); font-size: var(--fs-sm); }
    .hint { color: var(--c-muted); }
    .error { color: var(--c-danger); animation: error-in var(--speed) var(--ease) backwards; }
    @keyframes error-in { from { opacity: 0; transform: translateY(-4px); } }
  `,
})
export class FormFieldComponent {
  readonly label = input.required<string>();
  /** The form control this field shows errors for. */
  readonly control = input<AbstractControl | null>(null);
  readonly hint = input('');
  readonly required = input(false);

  /** Counts every change of the control (value, validity, touched...) so the message follows it. */
  private readonly changes = toSignal(
    toObservable(this.control).pipe(
      switchMap((c) => (c ? c.events : EMPTY)),
      map(() => Math.random()),
    ),
    { initialValue: 0 },
  );

  protected readonly message = computed(() => {
    this.changes(); // re-run whenever the control changes
    const c = this.control();
    return c && c.invalid && (c.touched || c.dirty) ? errorMessage(c.errors) : '';
  });
}
