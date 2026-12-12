import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import type { Booking } from '@data/models/booking.model';
import type { Review } from '@data/models/review.model';
import type { Venue } from '@data/models/venue.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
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
  imports: [DatePipe, RouterLink, DataStateComponent, RatingStarsComponent],
  template: `

    <main class="venue-details-page">
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!venue()" emptyTitle="Venue not found" (retry)="loadDetails()">
        @if (venue(); as currentVenue) {
          <nav class="v-breadcrumb" aria-label="Breadcrumb"><a routerLink="/">Home</a><span>/</span><a routerLink="/venues">Venues</a><span>/</span><span aria-current="page">{{ currentVenue.name }}</span></nav>
          <header class="title-row">
            <div>
              <h1>{{ currentVenue.name }}</h1>
              <p class="meta-line">
                <span class="rating"><span class="star" aria-hidden="true">★</span><strong>{{ currentVenue.rating.average }}</strong> ({{ currentVenue.rating.count }} reviews)</span>
                <span>{{ currentVenue.location.city }}</span>
                <span>{{ currentVenue.capacity.min }} – {{ currentVenue.capacity.max }} guests</span>
              </p>
            </div>
            <a class="v-btn v-btn-outline" routerLink="/venues"><span aria-hidden="true">←</span> All venues</a>
          </header>

          <section class="gallery" aria-label="Venue photos">
            @if ((currentVenue.images ?? [])[0]; as mainImage) { <img class="main-photo" [src]="mainImage" [alt]="currentVenue.name" /> }
            @else { <div class="main-photo placeholder">Venue photo</div> }
            @for (slot of tileSlots; track slot) {
              @if ((currentVenue.images ?? [])[slot]; as tileImage) { <img class="tile" [src]="tileImage" [alt]="currentVenue.name" loading="lazy" /> }
              @else { <div class="tile placeholder" [class.alt]="slot % 3 === 0">Venue photo</div> }
            }
          </section>

          <div class="detail-columns">
            <div class="detail-main">
              <section class="fact-tiles" aria-label="Key facts">
                <div><span>Capacity</span><strong>{{ currentVenue.capacity.max }} guests</strong></div>
                <div><span>Area</span><strong>{{ currentVenue.areaSqm }} m²</strong></div>
                <div><span>Pricing</span><strong>{{ currentVenue.pricing.model === 'per-hour' ? 'Per hour' : 'Per day' }}</strong></div>
                <div><span>Event types</span><strong>{{ (currentVenue.eventTypes ?? []).length || 'Ask' }}</strong></div>
              </section>

              <section class="block">
                <h2>About this venue</h2>
                <p>{{ currentVenue.description }}</p>
              </section>

              <section class="block">
                <h2>Amenities</h2>
                @if ((currentVenue.amenities ?? []).length) { <ul class="bullets">@for (amenity of (currentVenue.amenities ?? []); track amenity) { <li>{{ amenity }}</li> }</ul> }
                @else { <p>Ask the provider about available amenities.</p> }
              </section>

              <section class="block">
                <h2>Event types</h2>
                @if ((currentVenue.eventTypes ?? []).length) { <ul class="bullets">@for (eventType of (currentVenue.eventTypes ?? []); track eventType) { <li>{{ eventType }}</li> }</ul> }
                @else { <p>Ask the provider about supported event types.</p> }
              </section>

              <section class="block">
                <h2>Booking terms</h2>
                <p>{{ currentVenue.bookingTerms }}</p>
              </section>

              <section class="hosted-by">
                <span class="host-logo" aria-hidden="true">{{ (currentVenue.company?.name || 'V').charAt(0) }}</span>
                <div><small>HOSTED BY</small><strong>{{ currentVenue.company?.name || 'Venue provider' }}</strong></div>
                <a class="v-btn v-btn-outline" [routerLink]="['/companies', currentVenue.companyId]">View profile</a>
              </section>
            </div>

            <aside class="booking-card">
              <div class="booking-price"><strong>{{ currentVenue.pricing.price }} {{ currentVenue.pricing.currency }}</strong><span>/ {{ currentVenue.pricing.model === 'per-hour' ? 'hour' : 'day' }}</span></div>
              <dl class="booking-facts">
                <div><dt>Capacity</dt><dd>{{ currentVenue.capacity.min }}–{{ currentVenue.capacity.max }} guests</dd></div>
                <div><dt>Area</dt><dd>{{ currentVenue.areaSqm }} m²</dd></div>
                <div><dt>Location</dt><dd>{{ currentVenue.location.city }}</dd></div>
              </dl>
              @if (currentVenue.status === 'published') {
                <a class="v-btn v-btn-block book-button" [routerLink]="['/venues', currentVenue.id, 'book']">Request booking</a>
                <p class="note">You won't be charged until the host confirms.</p>
              } @else { <p class="unavailable" role="status">This venue is not available.</p> }
            </aside>
          </div>

          <section class="calendar-section">
            <div class="calendar-heading">
              <h2>Availability</h2>
              <div>
                <button type="button" aria-label="Previous month" (click)="changeMonth(-1)">‹</button>
                <strong>{{ calendarMonth() | date: 'MMMM yyyy' }}</strong>
                <button type="button" aria-label="Next month" (click)="changeMonth(1)">›</button>
              </div>
            </div>
            @if (availabilityError()) { <p role="status">{{ availabilityError() }}</p> }
            <div class="calendar-body">
              <div class="calendar-grid" role="grid" aria-label="Venue availability calendar">
                @for (weekday of weekdays; track weekday) { <span class="weekday" role="columnheader">{{ weekday }}</span> }
                @for (day of calendarDays(); track day.date) {
                  <span class="calendar-day" [class.other-month]="!day.inMonth" [class.blocked]="day.blocked" [class.booked]="day.booked" [attr.aria-label]="day.date + (day.blocked ? ', blocked' : day.booked ? ', booked' : ', available')">{{ day.dayNumber }}</span>
                }
              </div>
              <div class="legend" aria-label="Calendar legend"><span><i class="available-key"></i>Available</span><span><i class="blocked-key"></i>Unavailable</span><span><i class="booked-key"></i>Booked</span></div>
            </div>
          </section>

          <section class="reviews">
            <h2>Customer reviews ({{ currentVenue.rating.count }})</h2>
            <div class="review-layout">
              <aside class="review-summary"><strong>{{ currentVenue.rating.average }}<small> / 5</small></strong><app-rating-stars [value]="currentVenue.rating.average" /><span>Based on {{ currentVenue.rating.count }} reviews</span></aside>
              <div class="review-list">
                @if (reviewError()) { <p role="status">{{ reviewError() }}</p> }
                @else if (reviews().length === 0) { <p>No reviews yet.</p> }
                @else {
                  @for (review of reviews(); track review.id) {
                    <article class="review-card">
                      <div class="review-heading"><strong>{{ review.user.displayName }}</strong><app-rating-stars [value]="review.rating" /><small>{{ review.createdAt | date: 'mediumDate' }}</small></div>
                      @if (review.title) { <h3>{{ review.title }}</h3> }
                      <p>{{ review.body }}</p>
                    </article>
                  }
                }
              </div>
            </div>
          </section>
        }
      </app-data-state>
    </main>
  
  `,
  styles: `

    :host { display:block; }
    :host :is(h1,h2,h3) { color:var(--c-heading); font-family:var(--font-heading); font-weight:400; }
    .venue-details-page { inline-size:min(100%,80rem); margin-inline:auto; padding-block:1.25rem 3rem; }
    .title-row { display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; margin-block-end:1.5rem; }
    h1 { margin:0 0 .5rem; font-size:var(--fs-3xl); line-height:1.1; }
    .meta-line { display:flex; flex-wrap:wrap; gap:1.1rem; margin:0; color:var(--c-muted); font-size:var(--fs-md); }
    .meta-line .rating { color:var(--c-text); }
    .meta-line .star { color:var(--c-star); margin-inline-end:.3rem; }
    .gallery { display:grid; grid-template-columns:minmax(0,1.9fr) repeat(2,minmax(0,1fr)); grid-template-rows:repeat(2,14rem); gap:.75rem; margin-block-end:1.75rem; }
    .gallery > * { inline-size:100%; block-size:100%; object-fit:cover; border-radius:0; background:#e8dae4; }
    .main-photo { grid-row:1 / span 2; border-start-start-radius:1.25rem; border-end-start-radius:1.25rem; }
    .gallery > :nth-child(3) { border-start-end-radius:1.25rem; }
    .gallery > :nth-child(5) { border-end-end-radius:1.25rem; }
    .placeholder { display:grid; place-items:center; color:var(--c-muted); font-size:var(--fs-sm); }
    .placeholder.alt { background:#f0e3d2; }
    .detail-columns { display:grid; grid-template-columns:minmax(0,1fr) 27rem; gap:3rem; align-items:start; }
    .fact-tiles { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.75rem; margin-block-end:2rem; }
    .fact-tiles div { display:grid; gap:.3rem; padding:.9rem 1.1rem; border:1px solid var(--c-border); border-radius:var(--radius); background:var(--c-surface); }
    .fact-tiles span { color:var(--c-muted); font-size:var(--fs-xs); font-weight:700; letter-spacing:.07em; text-transform:uppercase; }
    .fact-tiles strong { font-size:var(--fs-lg); }
    .block { margin-block-end:1.75rem; }
    .block h2 { margin:0 0 .6rem; font-size:var(--fs-xl); }
    .block p { margin:0; color:var(--c-text); line-height:1.6; }
    .bullets { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.5rem 1rem; margin:0; padding:0; list-style:none; }
    .bullets li { display:flex; align-items:center; gap:.65rem; }
    .bullets li::before { content:''; flex:none; inline-size:.5rem; block-size:.5rem; border-radius:50%; background:var(--c-gold); }
    .hosted-by { display:flex; align-items:center; gap:1rem; padding:1.25rem 1.4rem; border-radius:var(--radius-lg); background:var(--c-surface-2); }
    .hosted-by > div { flex:1; display:grid; gap:.1rem; }
    .hosted-by small { color:var(--c-muted); font-size:var(--fs-xs); font-weight:700; letter-spacing:.07em; }
    .hosted-by strong { font-size:var(--fs-lg); }
    .host-logo { display:grid; place-items:center; inline-size:3.5rem; block-size:3.5rem; border-radius:var(--radius); background:var(--c-accent); color:var(--c-gold); font:700 1.3rem var(--font-heading); }
    .booking-card { position:sticky; inset-block-start:7.8rem; padding:1.6rem; border:1px solid var(--c-border); border-radius:var(--radius-xl); background:var(--c-surface); box-shadow:var(--shadow); }
    .booking-price { display:flex; align-items:baseline; gap:.4rem; margin-block-end:1.1rem; color:var(--c-muted); }
    .booking-price strong { color:var(--c-accent); font:400 1.9rem var(--font-heading); }
    .booking-facts { display:grid; gap:.1rem; margin:0 0 1.3rem; }
    .booking-facts div { display:flex; justify-content:space-between; padding-block:.7rem; border-block-end:1px solid var(--c-border); }
    .booking-facts dt { color:var(--c-muted); }
    .booking-facts dd { margin:0; font-weight:700; }
    .book-button { min-block-size:3.2rem; }
    .note { margin:.8rem 0 0; color:var(--c-muted); font-size:var(--fs-sm); text-align:center; }
    .unavailable { color:var(--c-danger); font-weight:700; }
    .calendar-section, .reviews { margin-block-start:2.5rem; padding:1.6rem; border:1px solid var(--c-border); border-radius:var(--radius-lg); background:var(--c-surface); }
    .calendar-section h2, .reviews h2 { margin:0; font-size:var(--fs-xl); }
    .calendar-heading { display:flex; justify-content:space-between; align-items:center; gap:1rem; }
    .calendar-heading div { display:flex; align-items:center; gap:.75rem; }
    .calendar-heading button { inline-size:2.25rem; block-size:2.25rem; border:1px solid var(--c-border); border-radius:50%; background:var(--c-surface); color:var(--c-accent); font-size:var(--fs-lg); cursor:pointer; }
    .calendar-body { display:grid; grid-template-columns:minmax(0,1fr) 10rem; align-items:center; gap:2rem; }
    .calendar-grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:.3rem; max-inline-size:54rem; margin-block-start:1rem; text-align:center; }
    .weekday { color:var(--c-muted); font-size:var(--fs-sm); font-weight:700; }
    .calendar-day { display:grid; place-items:center; min-block-size:2.5rem; border-radius:var(--radius); background:#e7f3eb; font-weight:650; }
    .calendar-day.other-month { opacity:.4; }
    .calendar-day.blocked { background:#f8e2e0; text-decoration:line-through; }
    .calendar-day.booked { background:#fff0ce; }
    .legend { display:grid; gap:.6rem; }
    .legend span { display:inline-flex; align-items:center; gap:.4rem; }
    .legend i { display:inline-block; inline-size:1rem; block-size:1rem; border:1px solid currentColor; border-radius:50%; }
    .available-key { background:#c9edcf; color:#62b775; }
    .booked-key { background:#fff0ce; color:#dfa83b; }
    .blocked-key { background:#f8e2e0; color:#e17676; }
    .reviews > h2 { padding-block-end:.75rem; border-block-end:1px solid var(--c-border); }
    .review-layout { display:grid; grid-template-columns:minmax(12rem,.7fr) minmax(0,2fr); gap:2rem; }
    .review-summary { display:grid; align-content:center; justify-items:center; gap:.35rem; padding:1rem; border-inline-end:1px solid var(--c-border); text-align:center; }
    .review-summary > strong { font-size:var(--fs-2xl); }
    .review-summary > strong small, .content-card small { color:var(--c-muted); font-size:var(--fs-md); }
    .review-summary > span { color:var(--c-muted); }
    .review-card { padding-block:1rem; border-block-end:1px solid var(--c-border); }
    .review-heading { display:flex; flex-wrap:wrap; align-items:center; gap:.6rem; }
    .review-heading small { margin-inline-start:auto; color:var(--c-muted); }
    .review-card h3, .review-card p { margin-block:.5rem; }
    @media (max-width:64rem) { .detail-columns { grid-template-columns:1fr; gap:2rem; } .booking-card { position:static; } .calendar-body { grid-template-columns:1fr; } .legend { display:flex; flex-wrap:wrap; gap:1rem; } }
    @media (max-width:42rem) { h1 { font-size:var(--fs-2xl); } .title-row { flex-direction:column; } .gallery { grid-template-columns:1fr 1fr; grid-template-rows:14rem repeat(2,7rem); } .main-photo { grid-column:1 / -1; grid-row:1; border-radius:1rem 1rem 0 0; } .gallery > :nth-child(3), .gallery > :nth-child(5) { border-radius:0; } .fact-tiles { grid-template-columns:repeat(2,1fr); } .bullets { grid-template-columns:repeat(2,1fr); } .review-layout { grid-template-columns:1fr; } .review-summary { border-inline-end:0; border-block-end:1px solid var(--c-border); } .hosted-by { flex-wrap:wrap; } }
  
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
  readonly availabilityError = signal('');
  readonly calendarMonth = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly tileSlots = [1, 2, 3, 4];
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
    this.availabilityError.set('');
    const venueId = this.route.snapshot.paramMap.get('id');
    if (!venueId) {
      this.error.set('A venue was not specified.');
      this.loading.set(false);
      return;
    }

    try {
      const venue = await firstValueFrom(this.venueRepository.get(venueId).pipe(timeout({ first: 10000 })));
      this.venue.set(venue);
      this.loading.set(false);
      void this.loadSecondaryDetails(venueId);
    } catch {
      this.error.set('Could not load venue details. Please try again.');
      this.venue.set(null);
      this.loading.set(false);
    }
  }

  private async loadSecondaryDetails(venueId: string): Promise<void> {
    const [bookingResult, reviewResult] = await Promise.allSettled([
        firstValueFrom(this.bookingsRepository.list({ kind: 'venue', refId: venueId, status: 'accepted' }).pipe(timeout({ first: 10000 }))),
        firstValueFrom(this.reviewsRepository.list({ targetId: venueId, targetType: 'venue', status: 'visible' }).pipe(timeout({ first: 10000 }))),
    ]);
    if (bookingResult.status === 'fulfilled') this.bookings.set(bookingResult.value);
    else this.availabilityError.set('Could not load live booking availability. Dates marked by the venue are still shown.');
    if (reviewResult.status === 'fulfilled') this.reviews.set(reviewResult.value);
    else this.reviewError.set('Could not load customer reviews. Please try again later.');
  }

  private formatDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
