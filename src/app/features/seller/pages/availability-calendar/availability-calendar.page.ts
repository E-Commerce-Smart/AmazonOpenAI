// Page #47   |   Owner: Sara Alrjoub   |   URL: /seller/calendar
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Booking } from '@data/models/booking.model';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import type { Service } from '@data/models/service.model';
import type { Venue } from '@data/models/venue.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { dateIsInRental, monthGrid, todayKey, type CalendarDay } from '../../seller.logic';

type ItemKind = 'product' | 'service' | 'venue';
interface CalendarItem { key: string; id: string; kind: ItemKind; name: string; blockedDates: string[]; }
interface DayActivity { label: string; kind: string; status: string; }

@Component({
  selector: 'app-availability-calendar-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss'],
  imports: [DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Availability calendar" subtitle="See booked, blocked, and free days before accepting work." />
      <div class="controls">
        <label>Item<select [value]="selectedKey()" (change)="selectItem($event)">@for (item of items(); track item.key) { <option [value]="item.key">{{ item.kind }} · {{ item.name }}</option> }</select></label>
        <div class="navigation"><button type="button" (click)="previousMonth()" aria-label="Previous month">←</button><button type="button" (click)="goToday()">Today</button><button type="button" (click)="nextMonth()" aria-label="Next month">→</button></div>
      </div>
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="items().length === 0" emptyTitle="Nothing to schedule" emptyMessage="Add a product, service, or venue to view its availability." (retry)="load()">
        <section class="calendar-panel">
          <div class="calendar-head"><div><p class="eyebrow">{{ selectedItem()?.kind }}</p><h2>{{ monthLabel() }}</h2></div><div class="legend"><span><i class="free"></i>Free</span><span><i class="booked"></i>Booked</span><span><i class="blocked"></i>Blocked</span></div></div>
          <div class="weekdays">@for (day of weekdays; track day) { <span>{{ day }}</span> }</div>
          <div class="calendar">@for (day of days(); track day.key) { <button type="button" [class.outside]="!day.inMonth" [class.today]="day.key === today" [class.booked]="dayStatus(day) === 'booked'" [class.blocked]="dayStatus(day) === 'blocked'" [class.selected]="selectedDate() === day.key" (click)="selectedDate.set(day.key)"><span>{{ day.dayNumber }}</span>@if (dayStatus(day) !== 'free') { <small>{{ dayStatus(day) }}</small> }</button> }</div>
        </section>
        @if (selectedDate()) { <section class="day-panel"><div><p class="eyebrow">Selected day</p><h2>{{ selectedDate() }}</h2></div>@if (selectedDayActivities().length === 0) { <p class="quiet">No rentals or bookings on this day.</p> } @for (activity of selectedDayActivities(); track activity.label) { <article><div><strong>{{ activity.label }}</strong><small>{{ activity.kind }}</small></div><app-status-badge [status]="activity.status" /></article> }</section> }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 72rem; margin: var(--space-4) auto; padding-inline: var(--space-3); } .controls, .calendar-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } .controls { padding: var(--space-3); margin-block-end: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } label { display: grid; gap: var(--space-1); min-width: min(24rem, 100%); font-weight: 600; } .navigation { display: flex; gap: var(--space-1); }
    .calendar-panel, .day-panel { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); box-shadow: var(--shadow); } h2, .eyebrow { margin: 0; } .eyebrow, .quiet, small { color: var(--c-muted); } .eyebrow { font-size: .72rem; letter-spacing: .08em; text-transform: uppercase; }
    .legend { display: flex; gap: var(--space-3); flex-wrap: wrap; } .legend span { display: flex; align-items: center; gap: var(--space-1); font-size: .85rem; } .legend i { width: .7rem; height: .7rem; border-radius: 50%; } .legend .free { background: var(--c-success); } .legend .booked { background: var(--c-danger); } .legend .blocked { background: var(--c-muted); }
    .weekdays, .calendar { display: grid; grid-template-columns: repeat(7, 1fr); } .weekdays { margin-block-start: var(--space-3); } .weekdays span { padding: var(--space-2); color: var(--c-muted); text-align: center; font-size: .75rem; font-weight: 700; text-transform: uppercase; }
    .calendar { gap: .35rem; } .calendar button { display: grid; align-content: space-between; min-height: 6rem; padding: var(--space-2); border: 1px solid var(--c-border); background: var(--c-bg); text-align: start; } .calendar button:hover, .calendar button.selected { border-color: var(--c-accent); box-shadow: 0 0 0 2px var(--c-accent-soft); } .calendar button.outside { opacity: .42; } .calendar button.today span { display: grid; place-items: center; width: 1.8rem; height: 1.8rem; border-radius: 50%; color: var(--c-on-accent); background: var(--c-accent); } .calendar button.booked { background: color-mix(in srgb, var(--c-danger) 10%, var(--c-surface)); border-color: color-mix(in srgb, var(--c-danger) 35%, var(--c-border)); } .calendar button.blocked { background: color-mix(in srgb, var(--c-muted) 12%, var(--c-surface)); }
    .day-panel { margin-block-start: var(--space-3); } .day-panel article { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); padding-block: var(--space-2); border-block-end: 1px solid var(--c-border); } .day-panel small { display: block; margin-block-start: .25rem; }
    @media (max-width: 42rem) { .controls, .calendar-head { align-items: stretch; flex-direction: column; } .calendar button { min-height: 4.2rem; padding: .35rem; } .calendar button small { font-size: .62rem; } .weekdays span { padding-inline: 0; font-size: .62rem; } }
  `,
})
export class AvailabilityCalendarPage {
  private readonly auth = inject(AuthService); private readonly rentalsRepository = inject(RentalsRepository); private readonly bookingsRepository = inject(BookingsRepository); private readonly productsRepository = inject(ProductsRepository); private readonly servicesRepository = inject(ServicesRepository); private readonly venuesRepository = inject(VenuesRepository);
  readonly rentals = signal<Rental[]>([]); readonly bookings = signal<Booking[]>([]); readonly products = signal<Product[]>([]); readonly services = signal<Service[]>([]); readonly venues = signal<Venue[]>([]); readonly isLoading = signal(true); readonly loadError = signal<string | null>(null);
  readonly today = todayKey(); readonly currentMonth = signal(new Date(`${this.today}T00:00:00`)); readonly selectedKey = signal(''); readonly selectedDate = signal(this.today); readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  readonly items = computed<CalendarItem[]>(() => [...this.products().map((item) => ({ key: `product:${item.id}`, id: item.id, kind: 'product' as const, name: item.name, blockedDates: item.availability.blockedDates ?? [] })), ...this.services().map((item) => ({ key: `service:${item.id}`, id: item.id, kind: 'service' as const, name: item.name, blockedDates: item.availability.blockedDates ?? [] })), ...this.venues().map((item) => ({ key: `venue:${item.id}`, id: item.id, kind: 'venue' as const, name: item.name, blockedDates: item.availability.blockedDates ?? [] }))]);
  readonly selectedItem = computed(() => this.items().find((item) => item.key === this.selectedKey()) ?? this.items()[0] ?? null);
  readonly days = computed(() => monthGrid(this.currentMonth().getFullYear(), this.currentMonth().getMonth()));
  readonly monthLabel = computed(() => this.currentMonth().toLocaleDateString(undefined, { month: 'long', year: 'numeric' }));
  readonly selectedDayActivities = computed<DayActivity[]>(() => { const item = this.selectedItem(); const date = this.selectedDate(); if (!item) return []; const activities: DayActivity[] = []; if (item.kind === 'product') for (const rental of this.rentals().filter((row) => row.productId === item.id && dateIsInRental(date, row))) activities.push({ label: rental.product.name, kind: rental.rentalNo, status: rental.status }); else for (const booking of this.bookings().filter((row) => row.refId === item.id && row.kind === item.kind && row.date === date)) activities.push({ label: booking.refName, kind: booking.bookingNo, status: booking.status }); return activities; });
  constructor() { void this.load(); }
  async load(): Promise<void> { this.isLoading.set(true); this.loadError.set(null); try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); const newestFirst = { companyId, sortBy: 'createdAt', order: 'desc' }; const [rentals, bookings, products, services, venues] = await Promise.all([firstValueFrom(this.rentalsRepository.list(newestFirst)), firstValueFrom(this.bookingsRepository.list(newestFirst)), firstValueFrom(this.productsRepository.list(newestFirst)), firstValueFrom(this.servicesRepository.list(newestFirst)), firstValueFrom(this.venuesRepository.list(newestFirst))]); this.rentals.set(rentals); this.bookings.set(bookings); this.products.set(products); this.services.set(services); this.venues.set(venues); if (!this.selectedKey()) this.selectedKey.set(this.items()[0]?.key ?? ''); } catch { this.loadError.set('We could not load availability. Please try again.'); } finally { this.isLoading.set(false); } }
  selectItem(event: Event): void { this.selectedKey.set((event.target as HTMLSelectElement).value); }
  previousMonth(): void { this.moveMonth(-1); } nextMonth(): void { this.moveMonth(1); } goToday(): void { this.currentMonth.set(new Date(`${this.today}T00:00:00`)); this.selectedDate.set(this.today); }
  dayStatus(day: CalendarDay): 'free' | 'booked' | 'blocked' { const item = this.selectedItem(); if (!item) return 'free'; if (item.blockedDates.includes(day.key)) return 'blocked'; if (item.kind === 'product' && this.rentals().some((rental) => rental.productId === item.id && !['rejected', 'cancelled', 'returned', 'completed'].includes(rental.status) && dateIsInRental(day.key, rental))) return 'booked'; if (item.kind !== 'product' && this.bookings().some((booking) => booking.refId === item.id && booking.kind === item.kind && booking.date === day.key && booking.status === 'accepted')) return 'booked'; return 'free'; }
  private moveMonth(amount: number): void { const date = new Date(this.currentMonth()); date.setMonth(date.getMonth() + amount, 1); this.currentMonth.set(date); }
}
