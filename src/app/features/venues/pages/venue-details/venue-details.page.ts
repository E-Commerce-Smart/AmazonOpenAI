import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import type { Booking } from '@data/models/booking.model';
import type { Review } from '@data/models/review.model';
import type { Venue } from '@data/models/venue.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { RatingStarsComponent } from '@shared/ui/rating-stars.component';

interface CalendarDay {
  date: string;
  dayNumber: number;
  inMonth: boolean;
  blocked: boolean;
  booked: boolean;
}

@Component({
  selector: 'app-venue-details-page',
  imports: [DatePipe, RouterLink, DataStateComponent, PageHeaderComponent, RatingStarsComponent],
  template: `
    <main class="venue-details-page">
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!venue()" emptyTitle="Venue not found" (retry)="loadDetails()">
        @if (venue(); as currentVenue) {
          <app-page-header [title]="currentVenue.name" [subtitle]="currentVenue.company.name" />
          <section class="gallery" aria-label="Venue photos">
            @for (image of currentVenue.images; track image) { <img [src]="image" [alt]="currentVenue.name" loading="lazy" /> }
            @if (currentVenue.images.length === 0) { <div class="image-placeholder">Venue photos</div> }
          </section>

          <section class="overview">
            <div>
              <p>{{ currentVenue.location.address }}, {{ currentVenue.location.city }}</p>
              <p>{{ currentVenue.description }}</p>
              <app-rating-stars [value]="currentVenue.rating.average" [showNumber]="true" />
              <span class="muted">({{ currentVenue.rating.count }} reviews)</span>
            </div>
            <div class="capacity-card">
              <strong>Capacity</strong>
              <p>{{ currentVenue.capacity.min }}–{{ currentVenue.capacity.max }} guests</p>
              @if (currentVenue.status === 'published') {
                <a class="book-button" [routerLink]="['/venues', currentVenue.id, 'book']">Book this venue</a>
              } @else { <p class="unavailable" role="status">This venue is not available.</p> }
            </div>
          </section>

          <section class="details-grid">
            <div class="content-card">
              <h2>Price</h2>
              <p class="price">{{ currentVenue.pricing.price }} {{ currentVenue.pricing.currency }} / {{ currentVenue.pricing.model }}</p>
              <p>{{ currentVenue.areaSqm }} m²</p>
            </div>
            <div class="content-card">
              <h2>Amenities</h2>
              @if (currentVenue.amenities.length) { <ul>@for (amenity of currentVenue.amenities; track amenity) { <li>{{ amenity }}</li> }</ul> }
              @else { <p>Ask the provider about available amenities.</p> }
            </div>
            <div class="content-card">
              <h2>Event types</h2>
              <ul>@for (eventType of currentVenue.eventTypes; track eventType) { <li>{{ eventType }}</li> }</ul>
            </div>
            <div class="content-card">
              <h2>Booking terms</h2>
              <p>{{ currentVenue.bookingTerms }}</p>
            </div>
          </section>

          <section class="content-card calendar-section">
            <div class="calendar-heading">
              <h2>Availability</h2>
              <div>
                <button type="button" aria-label="Previous month" (click)="changeMonth(-1)">‹</button>
                <strong>{{ calendarMonth() | date: 'MMMM yyyy' }}</strong>
                <button type="button" aria-label="Next month" (click)="changeMonth(1)">›</button>
              </div>
            </div>
            <div class="calendar-grid" role="grid" aria-label="Venue availability calendar">
              @for (weekday of weekdays; track weekday) { <span class="weekday" role="columnheader">{{ weekday }}</span> }
              @for (day of calendarDays(); track day.date) {
                <span class="calendar-day" [class.other-month]="!day.inMonth" [class.blocked]="day.blocked" [class.booked]="day.booked" [attr.aria-label]="day.date + (day.blocked ? ', blocked' : day.booked ? ', booked' : ', available')">{{ day.dayNumber }}</span>
              }
            </div>
            <p class="legend"><span class="blocked-key"></span> Unavailable <span class="booked-key"></span> Booked</p>
          </section>

          <section class="content-card reviews">
            <h2>Customer reviews</h2>
            @if (reviewError()) { <p role="status">{{ reviewError() }}</p> }
            @else if (reviews().length === 0) { <p>No reviews yet.</p> }
            @else {
              @for (review of reviews(); track review.id) {
                <article class="review-card">
                  <strong>{{ review.user.displayName }}</strong><app-rating-stars [value]="review.rating" />
                  @if (review.title) { <h3>{{ review.title }}</h3> }
                  <p>{{ review.body }}</p><small>{{ review.createdAt | date: 'mediumDate' }}</small>
                </article>
              }
            }
          </section>
        }
      </app-data-state>
    </main>
  `,
  styles: `
    :host { display: block; }
    .venue-details-page { width: min(100% - 2rem, 72rem); margin-inline: auto; padding-block: var(--space-5); }
    .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: var(--space-2); margin-block: var(--space-4); }
    .gallery img, .image-placeholder { width: 100%; height: 15rem; object-fit: cover; border-radius: var(--radius); background: var(--c-bg); }
    .image-placeholder { display: grid; place-items: center; color: var(--c-muted); }
    .overview { display: grid; grid-template-columns: 1fr minmax(12rem, 18rem); gap: var(--space-4); align-items: start; }
    .capacity-card, .content-card { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .capacity-card p { margin-block: var(--space-2); }
    .book-button { display: inline-block; margin-block-start: var(--space-2); padding: var(--space-3); border-radius: var(--radius); background: var(--c-accent); color: white; text-decoration: none; font-weight: 700; }
    .unavailable { color: var(--c-danger); font-weight: 700; }
    .muted, .content-card small { color: var(--c-muted); }
    .details-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: var(--space-3); margin-block: var(--space-4); }
    .content-card h2 { margin-block-start: 0; }
    .price { font-size: 1.2rem; font-weight: 700; }
    .calendar-heading { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); }
    .calendar-heading h2 { margin: 0; }
    .calendar-heading div { display: flex; align-items: center; gap: var(--space-2); }
    .calendar-heading button { width: 2.25rem; height: 2.25rem; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font-size: 1.25rem; cursor: pointer; }
    .calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-1); margin-block-start: var(--space-3); text-align: center; }
    .weekday { color: var(--c-muted); font-size: .85rem; font-weight: 700; }
    .calendar-day { display: grid; place-items: center; min-height: 2.5rem; border-radius: var(--radius); background: #e7f3eb; }
    .calendar-day.other-month { opacity: .4; }
    .calendar-day.blocked { background: #f8e2e0; text-decoration: line-through; }
    .calendar-day.booked { background: #fff0ce; }
    .legend { display: flex; align-items: center; gap: var(--space-2); color: var(--c-muted); }
    .blocked-key, .booked-key { width: .8rem; height: .8rem; border-radius: 50%; background: #f8e2e0; }
    .booked-key { margin-inline-start: var(--space-3); background: #fff0ce; }
    .review-card { padding-block: var(--space-3); border-block-start: 1px solid var(--c-border); }
    .review-card h3, .review-card p { margin-block: var(--space-2); }
    @media (max-width: 38rem) { .overview { grid-template-columns: 1fr; } .calendar-day { min-height: 2rem; } }
  `,
})
export class VenueDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly venueRepository = inject(VenuesRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly reviewsRepository = inject(ReviewsRepository);

  readonly venue = signal<Venue | null>(null);
  readonly bookings = signal<Booking[]>([]);
  readonly reviews = signal<Review[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly reviewError = signal('');
  readonly calendarMonth = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  readonly calendarDays = computed(() => {
    const month = this.calendarMonth();
    const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
    const gridStart = new Date(firstDay);
    gridStart.setDate(1 - firstDay.getDay());
    const blockedDates = this.venue()?.availability.blockedDates ?? [];
    const bookedDates = this.bookings().map((booking) => booking.date);
    return Array.from({ length: 42 }, (_, index): CalendarDay => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      const dateValue = this.formatDate(date);
      return {
        date: dateValue,
        dayNumber: date.getDate(),
        inMonth: date.getMonth() === month.getMonth(),
        blocked: blockedDates.includes(dateValue),
        booked: bookedDates.includes(dateValue),
      };
    });
  });

  constructor() { void this.loadDetails(); }

  changeMonth(offset: number): void {
    const month = this.calendarMonth();
    this.calendarMonth.set(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  }

  async loadDetails(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.reviewError.set('');
    const venueId = this.route.snapshot.paramMap.get('id');
    if (!venueId) {
      this.error.set('A venue was not specified.');
      this.loading.set(false);
      return;
    }

    try {
      const venue = await firstValueFrom(this.venueRepository.get(venueId));
      this.venue.set(venue);
      const bookingPromise = firstValueFrom(this.bookingsRepository.list({ kind: 'venue', refId: venueId, status: 'accepted' }));
      const reviewPromise = firstValueFrom(this.reviewsRepository.list({ targetId: venueId, targetType: 'venue', status: 'visible' }));
      const [bookings, reviews] = await Promise.all([bookingPromise, reviewPromise]);
      this.bookings.set(bookings);
      this.reviews.set(reviews);
    } catch {
      this.error.set('Could not load venue details. Please try again.');
      this.venue.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  private formatDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
