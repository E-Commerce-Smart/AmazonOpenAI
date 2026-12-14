import { DatePipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import type { FormControl } from '@angular/forms';
import { monthGrid, todayKey } from './seller.logic';

@Component({
  selector: 'app-seller-blocked-dates',
  imports: [DatePipe],
  template: `
    <fieldset [disabled]="disabled()">
      <legend>Blocked dates</legend>
      <p class="hint">Select any days your company is closed. Select a blocked day again to reopen it.</p>
      <div class="selection">
        <div class="calendar">
          <div class="month-nav">
            <button type="button" aria-label="Previous month" [disabled]="!canMove(-1)" (click)="moveMonth(-1)">‹</button>
            <strong aria-live="polite">{{ month() | date:'MMMM yyyy' }}</strong>
            <button type="button" aria-label="Next month" [disabled]="!canMove(1)" (click)="moveMonth(1)">›</button>
          </div>
          <div class="days">
            @for (weekday of weekdays; track weekday) { <span class="weekday">{{ weekday }}</span> }
            @for (day of days(); track day.key) {
              @if (day.inMonth) {
                <button type="button" [attr.aria-label]="day.key" [attr.aria-pressed]="isBlocked(day.key)"
                  [disabled]="!canSelect(day.key)" (click)="toggleDay(day.key)">{{ day.dayNumber }}</button>
              } @else { <span aria-hidden="true"></span> }
            }
          </div>
        </div>
        <div class="chosen">
          <strong aria-live="polite">{{ dates().length }} blocked {{ dates().length === 1 ? 'day' : 'days' }}</strong>
          @if (dates().length) {
            <ul aria-label="Selected blocked dates">
              @for (date of dates(); track date) {
                <li>{{ date | date:'mediumDate' }}
                  <button type="button" [attr.aria-label]="'Remove blocked date ' + date" (click)="toggleDay(date)">×</button>
                </li>
              }
            </ul>
          } @else {
            <p class="hint">No days selected.</p>
          }
        </div>
      </div>
    </fieldset>
  `,
  styles: `
    :host { display: block; margin-block: .4rem .65rem; }
    fieldset { margin: 0; padding: .75rem; border: 1px solid var(--c-border); border-radius: .8rem; min-inline-size: 0; }
    legend { padding-inline: .3rem; font-size: .95rem; font-weight: 700; }
    .hint { margin: 0 0 .55rem; color: var(--c-muted); font-size: .84rem; }
    .selection { display: flex; flex-wrap: wrap; align-items: flex-start; gap: .85rem; }
    .calendar { inline-size: min(100%, 18rem); }
    .month-nav { display: flex; align-items: center; justify-content: space-between; gap: .6rem; margin-block-end: .3rem; }
    .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .15rem; text-align: center; }
    .weekday { color: var(--c-muted); font-size: .72rem; }
    button { padding: 0 .25rem; min-block-size: 1.85rem; border: 1px solid transparent; border-radius: .42rem;
      background: var(--c-surface); color: var(--c-text); font: inherit; font-size: .82rem; cursor: pointer; }
    .month-nav button { min-inline-size: 1.85rem; border-color: var(--c-border); }
    .days button:hover:enabled { border-color: var(--c-accent); }
    .days button[aria-pressed="true"] { color: var(--c-on-accent); background: var(--c-accent); font-weight: 700; }
    button:disabled { opacity: .38; cursor: default; }
    .chosen { flex: 1 1 10rem; }
    .chosen .hint { margin-block-start: .3rem; }
    ul { display: flex; flex-wrap: wrap; gap: .3rem; max-block-size: 10rem; overflow-y: auto;
      margin: .4rem 0 0; padding: 0; list-style: none; }
    li { display: flex; align-items: center; gap: .2rem; padding: .1rem .2rem .1rem .5rem;
      border-radius: 1rem; background: var(--c-accent-soft); font-size: .8rem; }
    li button { min-inline-size: 1.55rem; min-block-size: 1.55rem; border-radius: 50%; }
  `,
})
export class SellerBlockedDatesComponent {
  readonly control = input.required<FormControl<string>>();
  readonly from = input('');
  readonly to = input('');
  readonly disabled = input(false);
  readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  private readonly selectedMonth = signal<string | null>(null);

  readonly month = computed(() => {
    const first = this.from().slice(0, 7);
    const last = this.to().slice(0, 7);
    const selected = this.selectedMonth() ?? (first || todayKey().slice(0, 7));
    if (first && selected < first) return first + '-01';
    if (last && selected > last) return last + '-01';
    return selected + '-01';
  });
  readonly days = computed(() => {
    const [year, month] = this.month().split('-').map(Number);
    return monthGrid(year, month - 1);
  });

  dates(): string[] {
    return this.control().value.split(',').map((date) => date.trim()).filter(Boolean);
  }

  isBlocked(date: string): boolean {
    return this.dates().includes(date);
  }

  canSelect(date: string): boolean {
    return (!this.from() || date >= this.from()) && (!this.to() || date <= this.to());
  }

  canMove(offset: number): boolean {
    const month = this.offsetMonth(offset);
    return (!this.from() || month >= this.from().slice(0, 7)) && (!this.to() || month <= this.to().slice(0, 7));
  }

  moveMonth(offset: number): void {
    if (this.canMove(offset)) this.selectedMonth.set(this.offsetMonth(offset));
  }

  toggleDay(date: string): void {
    if (this.disabled()) return;
    const dates = new Set(this.dates());
    if (!dates.delete(date)) {
      if (!this.canSelect(date)) return;
      dates.add(date);
    }
    this.control().setValue([...dates].sort().join(', '));
    this.control().markAsDirty();
  }

  private offsetMonth(offset: number): string {
    const date = new Date(this.month() + 'T00:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + offset);
    return date.toISOString().slice(0, 7);
  }
}
