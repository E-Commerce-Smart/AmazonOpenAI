// OWNER: Wadea (wadea) — the style guide page of the shared UI kit, open it at /ui-kit.
// Use it to check every component in light / dark mode and left-to-right / right-to-left.
import { Component, computed, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  ConfirmDialogComponent,
  DataStateComponent,
  DataTableComponent,
  FormFieldComponent,
  PageHeaderComponent,
  PaginationComponent,
  RatingStarsComponent,
  StatCardComponent,
  StatusBadgeComponent,
  StepperComponent,
  pageSlice,
  type TableColumn,
} from '@shared/ui';

type DataMode = 'data' | 'loading' | 'error' | 'empty';

const ALL_STATUSES = ['active', 'pending', 'rejected', 'draft', 'paid', 'shipped', 'cancelled', 'archived', 'confirmed', 'completed'];
const PAGE_SIZE = 4;

@Component({
  selector: 'app-ui-demo',
  imports: [
    ReactiveFormsModule,
    ConfirmDialogComponent,
    DataStateComponent,
    DataTableComponent,
    FormFieldComponent,
    PageHeaderComponent,
    PaginationComponent,
    RatingStarsComponent,
    StatCardComponent,
    StatusBadgeComponent,
    StepperComponent,
  ],
  template: `
    <main class="page">
      <app-page-header hero title="UI kit" subtitle="Every shared component, with the theme and direction switches">
        <button type="button" (click)="toggleTheme()">{{ isDark() ? '☀ Light' : '🌙 Dark' }}</button>
        <button type="button" (click)="toggleDirection()">{{ isRtl() ? 'LTR' : 'RTL' }}</button>
      </app-page-header>

      <section class="card">
        <h2>Data state</h2>
        <div class="row">
          @for (mode of modes; track mode) {
            <button type="button" [class.active]="dataMode() === mode" (click)="dataMode.set(mode)">{{ mode }}</button>
          }
        </div>
        <app-data-state
          [loading]="dataMode() === 'loading'"
          [error]="dataMode() === 'error' ? 'The server did not answer.' : ''"
          [empty]="dataMode() === 'empty'"
          emptyTitle="No products found"
          emptyMessage="Try a different search."
          (retry)="dataMode.set('data')"
        >
          <p>Your real page content shows here when there is data. Press another button to see the other states.</p>
        </app-data-state>
      </section>

      <section class="card">
        <h2>Progress steps</h2>
        <app-stepper [steps]="['Cart', 'Details', 'Payment', 'Confirm']" [current]="3" />
        <app-stepper [steps]="['Cart', 'Details', 'Payment', 'Confirm']" [current]="5" />
      </section>

      <section class="card">
        <h2>Number cards</h2>
        <div class="row">
          <app-stat-card label="Revenue" value="JOD 18,420" change="+12.4%" tone="good" />
          <app-stat-card label="Active rentals" value="27" change="5 due soon" tone="wait" />
          <app-stat-card label="Cancelled" value="3" change="-2" tone="bad" />
          <app-stat-card label="Rating" value="4.9" change="126 reviews" />
        </div>
      </section>

      <section class="card">
        <h2>Status badges</h2>
        <div class="row">
          @for (status of statuses; track status) { <app-status-badge [status]="status" /> }
        </div>
      </section>

      <section class="card">
        <h2>Rating stars</h2>
        <div class="row">
          <app-rating-stars [value]="rating()" [showNumber]="true" />
          <input type="range" min="0" max="5" step="0.5" [value]="rating()" (input)="onRatingChange($event)" aria-label="Rating" />
        </div>
      </section>

      <section class="card">
        <h2>Table and pagination</h2>
        <app-data-table [columns]="columns" [rows]="visibleRows()" caption="Sample events" (rowClick)="onRowClick($event)" />
        <app-pagination [total]="rows.length" [pageSize]="pageSize" [(page)]="page" />
        @if (lastClicked()) { <p class="note">You clicked: {{ lastClicked() }}</p> }
      </section>

      <section class="card">
        <h2>Form field</h2>
        <app-form-field label="Email" [required]="true" hint="We never share it." [control]="email">
          <input type="email" [formControl]="email" placeholder="you@example.com" />
        </app-form-field>
        <app-form-field label="Guests" [control]="guests">
          <input type="number" [formControl]="guests" />
        </app-form-field>
        <p class="note">Type something wrong, then leave the field, to see the message.</p>
      </section>

      <section class="card">
        <h2>Confirm dialog</h2>
        <button type="button" (click)="isDialogOpen.set(true)">Delete the event…</button>
        @if (deletedMessage()) { <p class="note">{{ deletedMessage() }}</p> }
        <app-confirm-dialog
          [open]="isDialogOpen()"
          title="Delete this event?"
          message="This cannot be undone."
          confirmLabel="Delete"
          [danger]="true"
          (confirmed)="onDeleteConfirmed()"
          (cancelled)="isDialogOpen.set(false)"
        />
      </section>
    </main>
  `,
  styles: `
    .page { max-inline-size: 56rem; margin-inline: auto; padding: var(--space-4) var(--space-3); display: grid; gap: var(--space-3); }
    .card { background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius); padding: var(--space-3) var(--space-4); box-shadow: var(--shadow); animation: card-in 320ms var(--ease) backwards; }
    .card:nth-of-type(2) { animation-delay: 60ms; } .card:nth-of-type(3) { animation-delay: 120ms; }
    .card:nth-of-type(4) { animation-delay: 180ms; } .card:nth-of-type(5) { animation-delay: 240ms; } .card:nth-of-type(6) { animation-delay: 300ms; }
    h2 { margin-block: 0 var(--space-3); font-size: 1.1rem; }
    .row { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; margin-block-end: var(--space-3); }
    .active { background: var(--c-accent); border-color: var(--c-accent); color: var(--c-on-accent); }
    .note { color: var(--c-muted); margin-block-end: 0; }
    @keyframes card-in { from { opacity: 0; transform: translateY(14px); } }
  `,
})
export class UiDemoPage {
  protected readonly modes: DataMode[] = ['data', 'loading', 'error', 'empty'];
  protected readonly statuses = ALL_STATUSES;
  protected readonly pageSize = PAGE_SIZE;

  protected readonly dataMode = signal<DataMode>('data');
  // the site is light by default; dark mode is a choice made on this page
  protected readonly isDark = signal(false);
  protected readonly isRtl = signal(false);
  protected readonly rating = signal(4);
  protected readonly page = signal(1);
  protected readonly isDialogOpen = signal(false);
  protected readonly deletedMessage = signal('');
  protected readonly lastClicked = signal('');

  protected readonly columns: TableColumn[] = [
    { key: 'name', label: 'Event' },
    { key: 'city', label: 'City' },
    { key: 'guests', label: 'Guests' },
    { key: 'status', label: 'Status' },
  ];
  protected readonly rows = [
    { name: 'Wedding', city: 'Amman', guests: 250, status: 'active' },
    { name: 'Conference', city: 'Irbid', guests: 120, status: 'pending' },
    { name: 'Birthday', city: 'Zarqa', guests: 40, status: 'draft' },
    { name: 'Product launch', city: 'Amman', guests: 300, status: 'active' },
    { name: 'Graduation', city: 'Aqaba', guests: 90, status: 'cancelled' },
    { name: 'Charity dinner', city: 'Amman', guests: 150, status: 'paid' },
  ];
  protected readonly visibleRows = computed(() => pageSlice(this.rows, this.page(), PAGE_SIZE));

  protected readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
  protected readonly guests = new FormControl(0, { nonNullable: true, validators: [Validators.min(1), Validators.max(500)] });

  protected toggleTheme(): void {
    this.isDark.update((value) => !value);
    document.documentElement.setAttribute('data-theme', this.isDark() ? 'dark' : 'light');
  }

  protected toggleDirection(): void {
    this.isRtl.update((value) => !value);
    document.documentElement.setAttribute('dir', this.isRtl() ? 'rtl' : 'ltr');
  }

  protected onRowClick(row: Record<string, unknown>): void {
    this.lastClicked.set(String(row['name']));
  }

  protected onRatingChange(event: Event): void {
    this.rating.set(Number((event.target as HTMLInputElement).value));
  }

  protected onDeleteConfirmed(): void {
    this.isDialogOpen.set(false);
    this.deletedMessage.set('Deleted (this is only a demo).');
  }
}
