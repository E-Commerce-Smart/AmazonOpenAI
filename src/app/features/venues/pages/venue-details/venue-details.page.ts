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
          <nav class="breadcrumbs" aria-label="Breadcrumb"><a routerLink="/">Home</a><span>›</span><a routerLink="/venues">Venues</a><span>›</span><span aria-current="page">{{ currentVenue.name }}</span></nav>
          <div class="title-row">
            <app-page-header [title]="currentVenue.name" [subtitle]="currentVenue.company?.name || 'Venue provider'" />
            <div class="rating-line"><app-rating-stars [value]="currentVenue.rating.average" [showNumber]="true" /><span class="muted">({{ currentVenue.rating.count }} reviews)</span></div>
          </div>
          <p class="venue-address"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>{{ currentVenue.location.address }}, {{ currentVenue.location.city }}</p>
          <section class="detail-hero">
            <div class="hero-main">
              <section class="gallery" aria-label="Venue photos">
                @for (image of (currentVenue.images ?? []); track image) { <img [src]="image" [alt]="currentVenue.name" loading="lazy" /> }
                @if ((currentVenue.images ?? []).length === 0) { <div class="image-placeholder">Venue photos</div> }
              </section>
              <p>{{ currentVenue.description }}</p>
            </div>
            <aside class="capacity-card">
              <h2>Book this venue</h2>
              <div class="booking-price"><strong>{{ currentVenue.pricing.price }} {{ currentVenue.pricing.currency }}</strong><span>/ {{ currentVenue.pricing.model }}</span></div>
              <div class="booking-fact"><span class="fact-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m2-10a3 3 0 1 0 0-6m1 9a5 5 0 0 1 3 5v2"/></svg></span><span class="fact-text"><strong>Capacity</strong><span>{{ currentVenue.capacity.min }}–{{ currentVenue.capacity.max }} guests</span></span></div>
              <div class="booking-fact"><span class="fact-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 4h16v16H4zM9 4v3m6-3v3M4 9h3m10 0h3M9 17v3m6-3v3M4 15h3m10 0h3"/></svg></span><span class="fact-text"><strong>Area</strong><span>{{ currentVenue.areaSqm }} m²</span></span></div>
              @if (currentVenue.status === 'published') {
                <a class="book-button" [routerLink]="['/venues', currentVenue.id, 'book']">Book this venue</a>
              } @else { <p class="unavailable" role="status">This venue is not available.</p> }
            </aside>
          </section>
          <section class="details-grid">
            <div class="content-card detail-card">
              <h2><span class="detail-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12V8a2 2 0 0 1 2-2h3a3 3 0 0 1 3 3v3m0-3a3 3 0 0 1 3-3h3a2 2 0 0 1 2 2v4M3 12h18v6H3zm2 6v3m14-3v3"/></svg></span>Amenities</h2>
              @if ((currentVenue.amenities ?? []).length) { <ul>@for (amenity of (currentVenue.amenities ?? []); track amenity) { <li>{{ amenity }}</li> }</ul> }
              @else { <p>Ask the provider about available amenities.</p> }
            </div>
            <div class="content-card detail-card">
              <h2><span class="detail-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18m-13 4h2m3 0h2m-7 4h2m3 0h2"/></svg></span>Event types</h2>
              @if ((currentVenue.eventTypes ?? []).length) { <ul>@for (eventType of (currentVenue.eventTypes ?? []); track eventType) { <li>{{ eventType }}</li> }</ul> }
              @else { <p>Ask the provider about supported event types.</p> }
            </div>
            <div class="content-card detail-card">
              <h2><span class="detail-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 2h6v4H9zm-1 9h8m-8 4h8m-8 4h5"/></svg></span>Booking terms</h2>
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

          <section class="content-card reviews">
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
    :host { display:block; background:#faf5ee; color:#261b23; --c-bg:#faf5ee; --c-surface:#fffaf4; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; --c-accent-soft:#f1e8de; --c-on-accent:#fffaf4; --c-heading:#60344e; --radius:.75rem; --shadow:0 6px 18px rgb(36 27 36 / .09); }
    :host :is(h1,h2,h3) { color:#60344e; font-family:Georgia,'Times New Roman',serif; }
    .venue-details-page { width:min(100% - 2rem,80rem); margin-inline:auto; padding-block:var(--space-5); }
    .breadcrumbs { display:flex; flex-wrap:wrap; gap:.55rem; margin-block-end:var(--space-2); color:var(--c-muted); font-size:.9rem; }
    .breadcrumbs a { color:var(--c-accent); text-decoration:none; }
    .title-row { display:flex; align-items:center; justify-content:space-between; gap:var(--space-3); }
    .venue-address { display:flex; align-items:center; gap:.5rem; margin-block:.25rem var(--space-3); color:#60344e; font-weight:700; }
    .venue-address svg { width:1.2rem; height:1.2rem; flex:none; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
    .detail-hero { display:grid; grid-template-columns:minmax(0,1fr) minmax(17rem,20rem); gap:var(--space-4); align-items:stretch; margin-block:var(--space-4); }
    .hero-main { min-width:0; }
    .gallery { display: grid; grid-template-columns:minmax(0,2fr) minmax(8rem,.9fr); grid-template-rows:repeat(2,minmax(7rem,1fr)); gap:var(--space-2); margin-block-end:var(--space-3); }
    .gallery img:first-child { grid-column:1; grid-row:1 / span 2; min-height:17rem; height:100%; }
    .gallery img:not(:first-child) { height:100%; min-height:7rem; }
    .gallery img, .image-placeholder { width: 100%; object-fit: cover; border-radius: var(--radius); background: var(--c-bg); }
    .gallery img { display:block; }
    .gallery .image-placeholder { grid-column:1 / -1; min-height:17rem; display:grid; place-items:center; }
    .hero-main>p { margin-block:.45rem; }
    .image-placeholder { display: grid; place-items: center; color: var(--c-muted); }
    .capacity-card, .content-card { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); box-shadow:var(--shadow); }
    .capacity-card { overflow:hidden; padding:0 var(--space-4) var(--space-4); align-self:start; }
    .capacity-card h2 { margin:0 calc(-1 * var(--space-4)) var(--space-3); padding:var(--space-3) var(--space-4); background:#60344e; color:#fffaf4; font:700 1.3rem Georgia,'Times New Roman',serif; }
    .booking-price { display:flex; align-items:baseline; gap:.5rem; padding-block:var(--space-2) var(--space-3); border-block-end:1px solid var(--c-border); }
    .booking-price strong { color:#60344e; font:700 1.7rem Georgia,'Times New Roman',serif; }
    .booking-fact { display:flex; align-items:center; gap:.75rem; padding-block:var(--space-2); border-block-end:1px solid var(--c-border); }
    .fact-icon,.detail-icon { display:grid; flex:0 0 2.75rem; place-items:center; width:2.75rem; height:2.75rem; border:1px solid #e3d8d0; border-radius:50%; background:#f1e8de; color:#60344e; }
    .fact-icon svg,.detail-icon svg { width:1.4rem; height:1.4rem; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
    .fact-text { display:grid; gap:.1rem; }
    .fact-text span { color:var(--c-muted); }
    .rating-line { display:flex; align-items:center; gap:var(--space-2); }
    .capacity-card p { margin-block: var(--space-2); }
    .book-button { display:flex; justify-content:center; align-items:center; min-height:3.25rem; width:100%; margin-block-start:var(--space-3); padding:.8rem 1rem; border:0; border-radius:.65rem; background:#60344e; color:#fffaf4; text-decoration:none; font-weight:700; transition:background-color .2s,color .2s; }
    .book-button:hover { background:#f4be82; color:#241b24; }
    .unavailable { color: var(--c-danger); font-weight: 700; }
    .muted, .content-card small { color: var(--c-muted); }
    .details-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); align-items:stretch; gap: var(--space-3); margin-block: var(--space-4); }
    .detail-card { display:flex; flex-direction:column; gap:.5rem; padding:var(--space-4); border:1px solid #e3d8d0; border-radius:.75rem; background:#fffaf4; box-shadow:var(--shadow); }
    .detail-card h2 { display:flex; align-items:center; gap:var(--space-2); margin:0; color:#60344e; font:700 1.25rem Georgia,'Times New Roman',serif; }
    .detail-card ul { margin-block:.2rem 0; padding-inline-start:1.5rem; line-height:1.7; }
    .calendar-section { padding:var(--space-4); border-color:#e3d8d0; background:#fffaf4; }
    :host .calendar-section { margin-block-end:var(--space-4); }
    .calendar-grid { max-width:54rem; }
    .calendar-day { border-radius:.6rem; font-weight:650; }
    .reviews { padding:var(--space-4); border-color:#e3d8d0; background:#fffaf4; }
    :host .reviews { margin-block-start:var(--space-4); }
    .content-card h2 { margin-block-start: 0; }
    .price { font-size: 1.2rem; font-weight: 700; }
    .calendar-heading { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); }
    .calendar-heading h2 { margin: 0; }
    .calendar-heading div { display: flex; align-items: center; gap: var(--space-2); }
    .calendar-heading button { width:2.25rem; height:2.25rem; border:1px solid var(--c-border); border-radius:50%; background:var(--c-surface); color:var(--c-accent); font-size:1.25rem; cursor:pointer; }
    .calendar-heading button svg { width:1rem; height:1rem; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; vertical-align:middle; }
    .calendar-body { display:grid; grid-template-columns:minmax(0,1fr) 10rem; align-items:center; gap:var(--space-4); }
    .calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-1); margin-block-start: var(--space-3); text-align: center; }
    .weekday { color: var(--c-muted); font-size: .85rem; font-weight: 700; }
    .calendar-day { display: grid; place-items: center; min-height: 2.5rem; border-radius: var(--radius); background: #e7f3eb; }
    .calendar-day.other-month { opacity: .4; }
    .calendar-day.blocked { background: #f8e2e0; text-decoration: line-through; }
    .calendar-day.booked { background: #fff0ce; }
    .legend { display:grid; gap:var(--space-2); color:var(--c-text); }
    .legend span { display:inline-flex; align-items:center; gap:.4rem; }
    .legend i { display:inline-block; width:1rem; height:1rem; border:1px solid currentColor; border-radius:50%; }
    .available-key { background:#c9edcf; color:#62b775; }
    .blocked-key, .booked-key { width: .8rem; height: .8rem; border-radius: 50%; background: #f8e2e0; }
    .booked-key { background: #fff0ce; color:#dfa83b; }
    .blocked-key { background:#f8e2e0; color:#e17676; }
    .reviews>h2 { padding-block-end:var(--space-2); border-block-end:1px solid var(--c-border); }
    .review-layout { display:grid; grid-template-columns:minmax(12rem,.7fr) minmax(0,2fr); gap:var(--space-4); }
    .review-summary { display:grid; align-content:center; justify-items:center; gap:.35rem; padding:var(--space-3); border-inline-end:1px solid var(--c-border); text-align:center; }
    .review-summary>strong { color:#261b23; font-size:2.2rem; }
    .review-summary>strong small { font-size:1rem; }
    .review-summary>span { color:var(--c-muted); }
    .review-list { min-width:0; }
    .review-card { padding-block:var(--space-3); border-block-end:1px solid var(--c-border); }
    .review-heading { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-2); }
    .review-heading small { margin-inline-start:auto; color:var(--c-muted); }
    .review-card h3, .review-card p { margin-block: var(--space-2); }
    @media (max-width: 56rem) { .detail-hero { grid-template-columns:minmax(0,1fr) minmax(15rem,18rem); } .calendar-body { grid-template-columns:1fr; } .legend { display:flex; } }
    @media (max-width: 42rem) { .detail-hero { grid-template-columns:1fr; } .details-grid { grid-template-columns:1fr; } .title-row { align-items:flex-start; flex-direction:column; } .review-layout { grid-template-columns:1fr; } .review-summary { border-inline-end:0; border-block-end:1px solid var(--c-border); } .gallery { grid-template-columns:minmax(0,2fr) minmax(5rem,.9fr); grid-template-rows:repeat(2,minmax(5rem,1fr)); } .gallery img:first-child { min-height:12rem; } .calendar-day { min-height:2rem; } }
    /* VELORA look (design layer): later rules win over the older ones above */
    .venue-details-page { width: min(100% - 2 * var(--gutter), var(--width-content)); }
    :host h1 { color: var(--c-accent); font-family: var(--font-heading); font-size: clamp(1.9rem, 3.4vw, 2.75rem); font-weight: 400; }
    :host :is(h2, h3) { color: var(--c-heading); font-family: var(--font-heading); font-weight: 400; }
    :host .breadcrumbs a { text-decoration: underline; }
    :host :is(.capacity-card, .content-card, .detail-card) { border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface) !important; box-shadow: none; }
    /* the booking card has no coloured title bar: a plain serif heading */
    :host .capacity-card h2 { margin: 0 0 var(--space-3); padding: var(--space-3) 0 0; background: transparent !important; color: var(--c-heading) !important; font-size: 1.25rem; font-weight: 400; }
    :host .booking-price strong { color: var(--c-accent); font-family: var(--font-heading); font-weight: 400; }
    :host .book-button { min-block-size: 3.25rem; border: 0; border-radius: var(--radius) !important; background: var(--c-accent) !important; color: var(--c-on-accent) !important; box-shadow: none; font-weight: 700; }
    :host .book-button:hover { background: var(--c-gold) !important; color: var(--c-on-gold) !important; }
    :host :is(.gallery img, .image-placeholder) { border-radius: var(--radius-xl); }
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
