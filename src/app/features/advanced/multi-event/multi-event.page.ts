// Module #27   |   Owner: Raghad   |   URL: /modules/multi-event
// Many events under one account, each with its own budget, suppliers, reports.
// Data used: events
// YOUR PROMPT: run  npm run task -- multi-event  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';

@Component({
  selector: 'app-multi-event-page',
  imports: [DatePipe, RouterLink, DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
  styleUrl: './raghad-palette.scss',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="Multi-event management"><a routerLink="/events/new">Create event</a></app-page-header>
      <label>Status <select #filter (change)="status.set(filter.value)"><option value="">All</option>@for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }</select></label>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="visible().length === 0" emptyTitle="No events found" (retry)="load()">
        <a empty-action routerLink="/events/new">Create event</a>
        <div class="table-wrap"><table>
          <caption>Event budgets and task progress</caption>
          <thead><tr><th>Event</th><th>Date</th><th>Status</th><th>Budget</th><th>Actual allocations</th><th>Remaining after commitments</th><th>Tasks</th><th>Requirements</th><th>Committed</th><th>Actions</th></tr></thead>
          <tbody>@for (event of visible(); track event.id) {
            <tr><td><a [routerLink]="['/events', event.id]">{{ event.name }}</a></td><td>{{ event.startDate | date }}</td><td><app-status-badge [status]="event.status" /></td>
              <td>{{ event.budget.total }} {{ event.budget.currency }}</td><td>{{ actual(event) }}</td><td>{{ event.budget.total - committedInBudgetCurrency(event) }}</td><td>{{ progress(event) }}%</td>
              <td>{{ summaries()[event.id]?.progress ?? 0 }}%</td>
              <td>@for (amount of summaries()[event.id]?.committed ?? []; track amount.currency) { <p>{{ amount.amount }} {{ amount.currency }}</p> }</td>
              <td><button type="button" (click)="setActive(event.id)" [disabled]="activeId() === event.id">{{ activeId() === event.id ? 'Active' : 'Set active' }}</button>
              <a routerLink="/modules/event-dashboard" [queryParams]="{ event: event.id }">Dashboard</a></td></tr>
          }</tbody>
        </table></div>
        @for (total of totals(); track total.currency) { <p>Total {{ total.currency }}: budget {{ total.budget }} · actual {{ total.actual }} · committed {{ total.committed }} · remaining after commitments {{ total.budget - total.committed }}</p> }
      </app-data-state>
      @if (storageError()) { <p role="alert">{{ storageError() }}</p> }
    </section>
  `,
  styles: `.table-wrap { overflow-x: auto; } table { inline-size: 100%; border-collapse: collapse; } th, td { padding: var(--space-2); text-align: start; border-block-end: 1px solid var(--c-border); } section { padding-inline: var(--space-3); }`,
})
export class MultiEventPage {
  private readonly repository = inject(EventsRepository);
  private readonly auth = inject(AuthService);
  private readonly requirements = inject(EventRequirementsRepository);
  private readonly orders = inject(OrdersRepository);
  private readonly rentals = inject(RentalsRepository);
  private readonly bookings = inject(BookingsRepository);
  readonly summaries = signal<Record<string, { progress: number; committed: { currency: string; amount: number }[] }>>({});
  readonly events = signal<EventPlan[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly storageError = signal('');
  readonly status = signal('');
  readonly activeId = signal('');
  readonly statuses: EventPlan['status'][] = ['draft', 'planning', 'confirmed', 'live', 'completed', 'cancelled'];
  readonly visible = computed(() => this.events().filter(event => !this.status() || event.status === this.status()).sort((first, second) => first.startDate.localeCompare(second.startDate)));
  readonly totals = computed(() => {
    const currencies = new Set(this.visible().map(event => event.budget.currency));
    return Array.from(currencies).map(currency => {
      const events = this.visible().filter(event => event.budget.currency === currency);
      return { currency, budget: events.reduce((sum, event) => sum + event.budget.total, 0), actual: events.reduce((sum, event) => sum + this.actual(event), 0), committed: events.reduce((sum, event) => sum + this.committedInBudgetCurrency(event), 0) };
    });
  });
  constructor() {
    try { this.activeId.set(localStorage.getItem('activeEventId') ?? ''); } catch { this.storageError.set('Active event storage is unavailable.'); }
    void this.load();
  }
  actual(event: EventPlan): number { return (event.budget.allocations ?? []).reduce((sum, allocation) => sum + allocation.actual, 0); }
  committedInBudgetCurrency(event: EventPlan): number {
    return this.summaries()[event.id]?.committed.find(total => total.currency === event.budget.currency)?.amount ?? 0;
  }
  progress(event: EventPlan): number {
    const tasks = event.tasks ?? [];
    return tasks.length ? Math.round(tasks.filter(task => task.done).length / tasks.length * 100) : 0;
  }
  setActive(id: string): void {
    if (!this.events().some(event => event.id === id)) return;
    try { localStorage.setItem('activeEventId', id); this.activeId.set(id); this.storageError.set(''); }
    catch { this.storageError.set('Could not save the active event on this device.'); }
  }
  async load(): Promise<void> {
    this.isLoading.set(true);
    this.error.set('');
    try {
      const userId = this.auth.profile()?.id;
      this.events.set(userId ? await firstValueFrom(this.repository.list({ userId })) : []);
      const summaries = await Promise.all(this.events().map(event => this.loadSummary(event.id)));
      this.summaries.set(Object.fromEntries(summaries));
    } catch { this.error.set('Could not load events. Please try again.'); }
    finally { this.isLoading.set(false); }
  }
  private async loadSummary(eventId: string) {
    const [requirements, orders, rentals, bookings] = await Promise.all([
      firstValueFrom(this.requirements.list({ eventId })), firstValueFrom(this.orders.list({ eventId })),
      firstValueFrom(this.rentals.list({ eventId })), firstValueFrom(this.bookings.list({ eventId })),
    ]);
    const amounts = [
      ...orders.filter(item => !['pending', 'cancelled', 'refunded'].includes(item.status)).map(item => ({ currency: item.totals.currency, amount: item.totals.total })),
      ...rentals.filter(item => !['requested', 'rejected', 'cancelled'].includes(item.status)).map(item => ({ currency: item.currency, amount: item.totalDue })),
      ...bookings.filter(item => ['accepted', 'completed'].includes(item.status)).map(item => ({ currency: item.price.currency, amount: item.price.total })),
    ];
    const committed = Array.from(new Set(amounts.map(item => item.currency))).map(currency => ({
      currency, amount: amounts.filter(item => item.currency === currency).reduce((sum, item) => sum + item.amount, 0),
    }));
    const progress = requirements.length ? Math.round(requirements.filter(item => item.status === 'done').length / requirements.length * 100) : 0;
    return [eventId, { committed, progress }] as const;
  }
}
