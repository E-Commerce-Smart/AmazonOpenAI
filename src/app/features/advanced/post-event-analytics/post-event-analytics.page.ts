import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { EventsRepository } from '@data/repositories/events.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Booking } from '@data/models/booking.model';
import type { Rental } from '@data/models/rental.model';
import type { Order } from '@data/models/order.model';
import type { Review } from '@data/models/review.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { FormFieldComponent } from '@shared/ui/form-field.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';

@Component({
  selector: 'app-post-event-analytics-page',
  imports: [ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <main class="report-page">
      <app-page-header title="Post-event report" subtitle="Review spending, suppliers, feedback, and issues." />
      <form class="event-picker" [formGroup]="form">
        <app-form-field label="Completed event" [control]="form.controls.eventId" [required]="true">
          <select formControlName="eventId" (change)="loadReport()" required><option value="">Choose an event</option>@for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }</select>
        </app-form-field>
        <button type="button" (click)="printReport()" [disabled]="!selectedEvent()">Print report</button>
      </form>
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!selectedEvent()" emptyTitle="Choose a completed event" emptyMessage="Select an event to prepare its report." (retry)="loadEvents()">
        @if (selectedEvent(); as event) {
          <section id="report-content">
            <h2>{{ event.name }}</h2><p>{{ event.startDate }} · {{ event.location.city }}</p>
            <section class="summary-grid">
              <article><span>Planned budget</span><strong>{{ event.budget.total }} {{ event.budget.currency }}</strong></article>
              <article><span>Actual spend</span><strong>{{ actualSpend() }} {{ event.budget.currency }}</strong></article>
              <article [class.positive]="difference() >= 0" [class.negative]="difference() < 0"><span>Under / over budget</span><strong>{{ difference() }} {{ event.budget.currency }}</strong></article>
            </section>
            <section class="report-section"><h2>Spend by supplier and type</h2>
              @if (spendRows().length === 0) { <p>No linked purchases or bookings were found.</p> }
              @else { <div class="table-wrap"><table><thead><tr><th>Supplier</th><th>Type</th><th>Amount</th></tr></thead><tbody>@for (row of spendRows(); track row.key) { <tr><td>{{ row.supplier }}</td><td>{{ row.type }}</td><td>{{ row.amount }} {{ event.budget.currency }}</td></tr> }</tbody></table></div> }
            </section>
            <section class="report-section"><h2>Issues</h2>
              @if (issues().length === 0) { <p>No cancelled or late bookings and rentals.</p> }
              @for (issue of issues(); track issue.key) { <article class="issue"><strong>{{ issue.name }}</strong><span>{{ issue.status }}</span><small>{{ issue.supplier }}</small></article> }
            </section>
            <section class="report-section"><h2>Customer feedback</h2>
              @if (reviews().length === 0) { <p>No event-linked reviews were found.</p> }
              @for (review of reviews(); track review.id) { <article class="feedback"><strong>{{ review.user.displayName }} · {{ review.rating }}/5</strong><p>{{ review.body }}</p></article> }
            </section>
          </section>
        }
      </app-data-state>
    </main>
  `,
  styles: `
    :host :is(h1,h2,h3) { color:var(--c-text); font-family:var(--font-heading); }
    :host :is(.summary-grid article,.issue,.feedback) { border-color:var(--c-border); border-radius:var(--radius-lg); background:var(--c-surface); box-shadow:0 5px 18px rgb(36 27 36 / .08); }
    :host .report-page button { background:var(--c-accent); color:#fffaf4; }
    :host :is(h1,h2,h3) { font-family:var(--font-heading); color:var(--c-text); }
    :host :is(.summary-grid article,.issue,.feedback) { background:var(--c-surface); border-radius:var(--radius-lg); box-shadow:0 5px 18px rgb(38 27 35 / .1); }
    :host { --radius:1rem; --shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host :is(h1,h2,h3) { color:var(--c-text); font-family:var(--font-heading); }
    .summary-grid article,.issue,.feedback { border-radius:var(--radius); box-shadow:0 4px 14px rgb(38 27 35 / .07); }
    :host { display:block; background:var(--c-bg); color:var(--c-text); --c-bg:#faf5ee; --c-surface:#fffaf4; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; --c-accent-soft:#f3e6ee; --c-on-accent:#fff7ec; }
    :host { display:block; } .report-page { width:min(100% - 2rem, 72rem); margin-inline:auto; padding-block:var(--space-5); }
    .event-picker { display:flex; flex-wrap:wrap; align-items:end; gap:var(--space-3); margin-block:var(--space-4); } .event-picker app-form-field { flex:1; min-width:15rem; }
    select { width:100%; padding:var(--space-2); border:1px solid var(--c-border); border-radius:var(--radius); background:var(--c-surface); color:var(--c-text); font:inherit; }
    button { padding:var(--space-2) var(--space-3); border:0; border-radius:var(--radius); background:var(--c-accent); color:white; font:inherit; cursor:pointer; }
    .summary-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(12rem,1fr)); gap:var(--space-3); margin-block:var(--space-4); }
    .summary-grid article { display:grid; gap:var(--space-2); padding:var(--space-4); border:1px solid var(--c-border); border-radius:var(--radius); background:var(--c-surface); }
    .summary-grid span, small { color:var(--c-muted); } .summary-grid strong { font-size:var(--fs-xl); } .positive strong { color:var(--c-success); } .negative strong { color:var(--c-danger); }
    .report-section { margin-block:var(--space-5); } .table-wrap { overflow-x:auto; } table { width:100%; border-collapse:collapse; } th,td { padding:var(--space-3); border:1px solid var(--c-border); text-align:start; }
    .issue,.feedback { display:flex; flex-direction:column; gap:var(--space-1); margin-block:var(--space-2); padding:var(--space-3); border-inline-start:3px solid var(--c-danger); background:var(--c-surface); } .feedback { border-color:var(--c-accent); } .feedback p { margin:0; }
    @media print { app-page-header,.event-picker,button { display:none !important; } .report-page { width:100%; padding:0; } .summary-grid article,.issue,.feedback { break-inside:avoid; } }
  `,
})
export class PostEventAnalyticsPage {
  private readonly auth = inject(AuthService);
  private readonly eventRepository = inject(EventsRepository);
  private readonly bookingRepository = inject(BookingsRepository);
  private readonly rentalRepository = inject(RentalsRepository);
  private readonly orderRepository = inject(OrdersRepository);
  private readonly reviewRepository = inject(ReviewsRepository);
  private readonly formBuilder = inject(FormBuilder);

  readonly events = signal<EventPlan[]>([]);
  readonly selectedEvent = signal<EventPlan | null>(null);
  readonly bookings = signal<Booking[]>([]);
  readonly rentals = signal<Rental[]>([]);
  readonly orders = signal<Order[]>([]);
  readonly reviews = signal<Review[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly form = this.formBuilder.nonNullable.group({ eventId: ['', Validators.required] });
  readonly actualSpend = computed(() => this.bookings().reduce((sum, booking) => sum + booking.price.total, 0) + this.rentals().reduce((sum, rental) => sum + rental.totalDue, 0) + this.orders().reduce((sum, order) => sum + order.totals.total, 0));
  readonly difference = computed(() => (this.selectedEvent()?.budget.total ?? 0) - this.actualSpend());
  readonly spendRows = computed(() => [
    ...this.bookings().map((booking) => ({ key: `booking-${booking.id}`, supplier: booking.companyId, type: `${booking.kind} booking`, amount: booking.price.total })),
    ...this.rentals().map((rental) => ({ key: `rental-${rental.id}`, supplier: rental.companyId, type: 'rental', amount: rental.totalDue })),
    ...this.orders().map((order) => ({ key: `order-${order.id}`, supplier: order.companyId, type: 'order', amount: order.totals.total })),
  ]);
  readonly issues = computed(() => [
    ...this.bookings().filter((booking) => booking.status === 'cancelled').map((booking) => ({ key: booking.id, name: booking.refName, supplier: booking.companyId, status: 'cancelled' })),
    ...this.rentals().filter((rental) => rental.status === 'cancelled' || rental.status === 'late').map((rental) => ({ key: rental.id, name: rental.product.name, supplier: rental.companyId, status: rental.status })),
  ]);

  constructor() { void this.loadEvents(); }
  async loadEvents(): Promise<void> {
    this.loading.set(true); this.error.set('');
    try { await this.auth.whenReady(); const userId = this.auth.profile()?.uid; this.events.set(userId ? (await firstValueFrom(this.eventRepository.list({ userId, status: 'completed' }))) : []); }
    catch { this.error.set('Could not load completed events. Please try again.'); }
    finally { this.loading.set(false); }
  }
  async loadReport(): Promise<void> {
    const eventId = this.form.controls.eventId.value; const event = this.events().find((item) => item.id === eventId);
    this.selectedEvent.set(event ?? null); this.bookings.set([]); this.rentals.set([]); this.orders.set([]); this.reviews.set([]);
    if (!event) return;
    this.loading.set(true); this.error.set('');
    try {
      const [bookings, rentals, orders, reviews] = await Promise.all([
        firstValueFrom(this.bookingRepository.list({ eventId })), firstValueFrom(this.rentalRepository.list({ eventId })),
        firstValueFrom(this.orderRepository.list({ eventId })), firstValueFrom(this.reviewRepository.list({ targetId: eventId, status: 'visible' })),
      ]);
      this.bookings.set(bookings); this.rentals.set(rentals); this.orders.set(orders); this.reviews.set(reviews);
    } catch { this.error.set('Could not load this event report. Please try again.'); }
    finally { this.loading.set(false); }
  }
  printReport(): void { window.print(); }
}
