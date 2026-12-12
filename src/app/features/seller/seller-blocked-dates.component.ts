import { Component, input, signal } from '@angular/core';
import type { FormControl } from '@angular/forms';

@Component({
  selector: 'app-seller-blocked-dates',
  template: `
    <div class="date-input">
      <label>
        <span>Blocked dates</span>
        <input #picker type="date" [min]="from()" [max]="to()" [disabled]="disabled()" (input)="refreshDate(picker)" />
      </label>
      <button type="button" [disabled]="disabled() || !canAdd()" (click)="addDate(picker)">+ Add date</button>
    </div>
    @if (dates().length) {
      <ul aria-label="Selected blocked dates">
        @for (date of dates(); track date) {
          <li>{{ date }} <button type="button" [attr.aria-label]="'Remove blocked date ' + date"
            [disabled]="disabled()" (click)="removeDate(date, picker)">×</button></li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: block; grid-column: 1 / -1; margin-block: .25rem .65rem; }
    label { display: grid; gap: .3rem; font-size: .9rem; font-weight: 600; }
    .date-input { display: flex; align-items: end; flex-wrap: wrap; gap: .45rem; }
    input { width: min(12rem, 100%); box-sizing: border-box; padding: .4rem .55rem; border: 1px solid var(--c-border); border-radius: .55rem; color: var(--c-text); background: var(--c-surface); }
    button { padding: .3rem .6rem; border: 1px solid var(--c-border); border-radius: .55rem; background: var(--c-accent-soft); color: var(--c-accent); font: inherit; font-size: .8rem; cursor: pointer; }
    button:disabled { opacity: .5; cursor: default; }
    ul { display: flex; flex-wrap: wrap; gap: .35rem; margin: .4rem 0 0; padding: 0; list-style: none; }
    li { display: flex; align-items: center; gap: .25rem; padding: .15rem .25rem .15rem .5rem; border-radius: 1rem; background: var(--c-accent-soft); font-size: .82rem; }
    li button { padding: .1rem .4rem; background: var(--c-surface); }
  `,
})
export class SellerBlockedDatesComponent {
  readonly control = input.required<FormControl<string>>();
  readonly from = input('');
  readonly to = input('');
  readonly disabled = input(false);
  readonly dateToAdd = signal('');

  dates(): string[] {
    return [...new Set(this.control().value.split(',').map((date) => date.trim()).filter(Boolean))];
  }

  canAdd(): boolean {
    const date = this.dateToAdd();
    return !!date && (!this.from() || date >= this.from()) && (!this.to() || date <= this.to()) && !this.dates().includes(date);
  }

  refreshDate(picker: HTMLInputElement): void { this.dateToAdd.set(picker.value); }

  addDate(picker: HTMLInputElement): void {
    if (!this.canAdd()) return;
    this.saveDates([...this.dates(), picker.value].sort());
    picker.value = '';
    this.refreshDate(picker);
  }

  removeDate(date: string, picker: HTMLInputElement): void {
    this.saveDates(this.dates().filter((entry) => entry !== date));
    this.refreshDate(picker);
  }

  private saveDates(dates: string[]): void {
    this.control().setValue(dates.join(', '));
    this.control().markAsDirty();
  }
}
