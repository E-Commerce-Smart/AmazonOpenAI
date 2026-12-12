import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import type { Booking } from '@data/models/booking.model';
import type { CateringOffer } from '@data/models/catering-offer.model';
import type { Review } from '@data/models/review.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { RatingStarsComponent } from '@shared/ui/rating-stars.component';

@Component({
  selector: 'app-catering-details-page',
  imports: [DatePipe, RouterLink, DataStateComponent, PageHeaderComponent, RatingStarsComponent],
  template: `
    <main class="catering-details-page">
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!offer()" emptyTitle="Catering offer not found" (retry)="loadDetails()">
        @if (offer(); as currentOffer) {
          <nav class="breadcrumbs" aria-label="Breadcrumb"><a routerLink="/">Home</a><span>›</span><a routerLink="/catering">Catering</a><span>›</span><span aria-current="page">{{ currentOffer.name }}</span></nav>
          <div class="title-row">
            <app-page-header [title]="currentOffer.name" [subtitle]="currentOffer.company?.name || 'Catering provider'" />
            <div class="rating-line"><app-rating-stars [value]="currentOffer.rating.average" [showNumber]="true" /><span class="muted">({{ currentOffer.rating.count }} reviews)</span></div>
          </div>
          <section class="detail-hero">
            <div class="hero-main">
              <section class="gallery" aria-label="Catering photos">
                @for (image of (currentOffer.images ?? []); track image) { <img [src]="image" [alt]="currentOffer.name" loading="lazy" /> }
                @if ((currentOffer.images ?? []).length === 0) { <div class="image-placeholder">Catering photos</div> }
              </section>
              <p class="kind">{{ currentOffer.kind }}</p>
              <p>{{ currentOffer.description }}</p>
            </div>
            <aside class="booking-card">
              <h2>Book this catering</h2>
              <div class="booking-price"><strong>{{ currentOffer.pricePerPerson }}</strong><span>/ person</span></div>
              <div class="booking-fact"><strong>Minimum guests</strong><span>{{ currentOffer.minimumOrderGuests }} guests</span></div>
              <div class="booking-fact"><strong>Booking notice</strong><span>{{ currentOffer.leadTimeHours }} hours</span></div>
              @if (currentOffer.status === 'published') {
                <a class="book-button" [routerLink]="['/catering', currentOffer.id, 'book']">Book catering</a>
              } @else { <p class="unavailable" role="status">This catering offer is not available.</p> }
            </aside>
          </section>

          <section class="content-section content-card">
            <h2>Menu</h2>
            @if ((currentOffer.menu ?? []).length === 0) { <p>Menu details are available from the caterer.</p> }
            @else {
              <div class="menu-grid">
                @for (menuItem of (currentOffer.menu ?? []); track menuItem.name) {
                  <article class="menu-item">
                    <h3>{{ menuItem.name }}</h3>
                    <p>{{ menuItem.description }}</p>
                    @if ((menuItem.dietaryTags ?? []).length) {
                      <ul class="tags">@for (tag of (menuItem.dietaryTags ?? []); track tag) { <li>{{ tag }}</li> }</ul>
                    }
                  </article>
                }
              </div>
            }
          </section>

          <section class="content-section content-card">
            <h2>Packages</h2>
            @if ((currentOffer.packages ?? []).length) {
              <div class="package-grid">
                @for (package of (currentOffer.packages ?? []); track package.id) {
                  <article class="package-card">
                    <h3>{{ package.name }}</h3>
                    <p class="price">{{ package.pricePerPerson }} per person</p>
                    <ul>@for (item of package.items; track item) { <li>{{ item }}</li> }</ul>
                  </article>
                }
              </div>
            } @else { <p>Contact the caterer for package details.</p> }
          </section>

          <section class="content-section availability content-card">
            <h2>Availability</h2>
            @if (availabilityError()) { <p role="status">{{ availabilityError() }}</p> }
            <p>Available from {{ currentOffer.availability.from }} to {{ currentOffer.availability.to }}.</p>
            @if (currentOffer.availability.blockedDates?.length) {
              <p>Unavailable dates: {{ currentOffer.availability.blockedDates?.join(', ') }}</p>
            }
            @if (bookedDates().length) { <p>Already booked: {{ bookedDates().join(', ') }}</p> }
            <p>Minimum notice: {{ currentOffer.leadTimeHours }} hours.</p>
          </section>

          <section class="content-section reviews content-card">
            <h2>Customer reviews ({{ currentOffer.rating.count }})</h2>
            <div class="review-layout">
              <aside class="review-summary"><strong>{{ currentOffer.rating.average }}<small> / 5</small></strong><app-rating-stars [value]="currentOffer.rating.average" /><span>Based on {{ currentOffer.rating.count }} reviews</span></aside>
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
    :host { display:block; background:var(--c-bg); color:var(--c-text); --surface:#fffaf4; --muted:#62525d; --border:#e3d8d0; --plum:#241b24; --mauve:#60344e; --gold:#f4be82; --radius:1rem; --shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host { display: block; }
    .catering-details-page { width: min(100% - 2rem, 72rem); margin-inline: auto; padding-block: var(--space-5); }
    .breadcrumbs { display:flex; flex-wrap:wrap; gap:.55rem; margin-block-end:var(--space-2); color:var(--muted); font-size:var(--fs-md); }
    .breadcrumbs a { color:var(--c-accent); text-decoration:none; }
    :host :is(h1,h2,h3) { color:var(--plum); font-family:var(--font-heading); }
    .title-row { display:flex; align-items:center; justify-content:space-between; gap:var(--space-3); }
    .rating-line { display:flex; align-items:center; gap:var(--space-2); }
    .muted,.review-heading small { color:var(--muted); }
    .detail-hero { display:grid; grid-template-columns:minmax(0,1fr) minmax(17rem,20rem); gap:var(--space-4); align-items:stretch; margin-block:var(--space-4); }
    .hero-main { min-width:0; padding:var(--space-3); border:1px solid var(--border); border-radius:var(--radius); background:var(--surface); box-shadow:var(--shadow); }
    .gallery { display:grid; grid-template-columns:minmax(0,2fr) minmax(8rem,.9fr); grid-template-rows:repeat(2,minmax(7rem,1fr)); gap:var(--space-2); margin-block-end:var(--space-3); }
    .gallery img { display:block; width:100%; height:100%; min-height:7rem; object-fit:cover; border-radius:var(--radius); background:#d8c0ad; }
    .gallery img:first-child { grid-column:1; grid-row:1 / span 2; min-height:17rem; }
    .image-placeholder { display:grid; grid-column:1 / -1; place-items:center; min-height:17rem; border-radius:var(--radius); background:#d8c0ad; color:var(--muted); }
    .hero-main>p { margin-block:.45rem; }
    .kind { color:var(--muted); text-transform:capitalize; }
    .booking-card,.content-card { border:1px solid var(--border); border-radius:var(--radius); background:linear-gradient(145deg,var(--surface),#f8eee6); box-shadow:var(--shadow); }
    .booking-card { align-self:start; overflow:hidden; padding:0 var(--space-4) var(--space-4); }
    .booking-card h2 { margin:0 calc(-1 * var(--space-4)) var(--space-3); padding:var(--space-3) var(--space-4); background:var(--mauve); color:#fffaf4; font:700 1.3rem var(--font-heading); }
    .booking-price { display:flex; align-items:baseline; gap:.5rem; padding-block:var(--space-2) var(--space-3); border-block-end:1px solid var(--border); }
    .booking-price strong { color:var(--mauve); font:700 1.7rem var(--font-heading); }
    .booking-fact { display:grid; gap:.15rem; padding-block:var(--space-2); border-block-end:1px solid var(--border); }
    .booking-fact span { color:var(--muted); }
    .book-button { display:flex; justify-content:center; margin-block-start:var(--space-3); padding:var(--space-3); border:0; border-radius:var(--radius); background:var(--mauve); color:#fffaf4; text-decoration:none; font-weight:700; }
    .book-button:hover { background:var(--gold); color:var(--plum); }
    .unavailable { color:#8a3042; font-weight:700; }
    .content-section { margin-block:var(--space-4); }
    .content-card { padding:var(--space-4); }
    .content-section h2 { margin-block-start: 0; }
    .menu-grid, .package-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr)); gap:var(--space-3); }
    .menu-item,.package-card { height:100%; padding:var(--space-3); border:1px solid var(--border); border-radius:var(--radius); background:var(--surface); box-shadow:0 4px 14px rgb(38 27 35 / .07); }
    .menu-item h3, .package-card h3 { margin-block-start: 0; }
    .tags { display:flex; flex-wrap:wrap; gap:var(--space-2); margin:0; padding:0; list-style:none; }
    .tags li { padding:var(--space-1) var(--space-2); border-radius:var(--radius); background:var(--c-surface-2); }
    .availability p { margin-block:.5rem; }
    .reviews>h2 { padding-block-end:var(--space-2); border-block-end:1px solid var(--border); }
    .review-layout { display:grid; grid-template-columns:minmax(12rem,.7fr) minmax(0,2fr); gap:var(--space-4); }
    .review-summary { display:grid; align-content:center; justify-items:center; gap:.35rem; padding:var(--space-3); border-inline-end:1px solid var(--border); text-align:center; }
    .review-summary>strong { color:var(--plum); font-size:var(--fs-2xl); }
    .review-summary>strong small,.review-summary>span { color:var(--muted); }
    .review-list { min-width:0; }
    .review-card { padding-block:var(--space-3); border:0; border-block-end:1px solid var(--border); border-radius:0; background:transparent; box-shadow:none; }
    .review-heading { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-2); }
    .review-heading small { margin-inline-start:auto; }
    .review-card h3,.review-card p { margin-block:var(--space-2); }
    @media (max-width:42rem) { .detail-hero,.review-layout { grid-template-columns:1fr; } .title-row { align-items:flex-start; flex-direction:column; } .review-summary { border-inline-end:0; border-block-end:1px solid var(--border); } .gallery { grid-template-columns:minmax(0,2fr) minmax(5rem,.9fr); grid-template-rows:repeat(2,minmax(5rem,1fr)); } .gallery img:first-child { min-height:12rem; } }

    /* VELORA look: flat white cards, calm serif title, gallery with one big photo, sticky booking card */
    :host :is(h1,h2,h3) { font-weight:400; }
    :host app-page-header { --space-4:0; }
    :host .detail-hero { grid-template-columns:minmax(0,1fr) 24rem; gap:2rem; }
    :host .gallery { grid-template-columns:repeat(2,minmax(0,1fr)); border-radius:var(--radius-lg); overflow:hidden; }
    :host .gallery img:first-child { grid-column:1 / -1; }
    :host .gallery img, :host .image-placeholder { border-radius:var(--radius-lg); }
    :host .book-box, :host .capacity-card { position:sticky; inset-block-start:7.8rem; padding:1.6rem !important; border:1px solid var(--c-border); border-radius:var(--radius-xl); background:var(--c-surface); box-shadow:var(--shadow); overflow:visible; }
    :host .book-box h2, :host .capacity-card h2 { margin:0 0 .75rem !important; padding:0 !important; background:transparent !important; color:var(--c-heading) !important; font:400 1.5rem var(--font-heading) !important; }
    :host .booking-price { color:var(--c-accent); font:400 1.9rem var(--font-heading); }
    :host .book-button { border-radius:var(--radius); background:var(--c-accent); color:var(--c-on-accent); }
    :host .book-button:hover { background:#4d2a3f; color:#fff; }
    :host .content-card, :host .detail-card { border-radius:var(--radius-lg); box-shadow:none; background:var(--c-surface); }
    @media (max-width:56rem) { :host .detail-hero { grid-template-columns:1fr; } :host .book-box, :host .capacity-card { position:static; } }
  `,
})
export class CateringDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly cateringRepository = inject(CateringRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly reviewsRepository = inject(ReviewsRepository);

  readonly offer = signal<CateringOffer | null>(null);
  readonly bookedDates = signal<string[]>([]);
  readonly reviews = signal<Review[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly reviewError = signal('');
  readonly availabilityError = signal('');

  constructor() { void this.loadDetails(); }

  async loadDetails(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.reviewError.set('');
    this.availabilityError.set('');
    const offerId = this.route.snapshot.paramMap.get('id');
    if (!offerId) {
      this.error.set('A catering offer was not specified.');
      this.loading.set(false);
      return;
    }
    try {
      const offer = await firstValueFrom(this.cateringRepository.get(offerId).pipe(timeout({ first: 10000 })));
      this.offer.set(offer);
      this.loading.set(false);
      void this.loadSecondaryDetails(offerId);
    } catch {
      this.error.set('Could not load this catering offer. Please try again.');
      this.offer.set(null);
      this.loading.set(false);
    }
  }

  private async loadSecondaryDetails(offerId: string): Promise<void> {
    const [bookingResult, reviewResult] = await Promise.allSettled([
        firstValueFrom(this.bookingsRepository.list({ kind: 'catering', refId: offerId, status: 'accepted' }).pipe(timeout({ first: 10000 }))),
        firstValueFrom(this.reviewsRepository.list({ targetId: offerId, targetType: 'catering', status: 'visible' }).pipe(timeout({ first: 10000 }))),
    ]);
    if (bookingResult.status === 'fulfilled') this.bookedDates.set(bookingResult.value.map((booking: Booking) => booking.date));
    else this.availabilityError.set('Could not load live booking availability. Dates marked by the caterer are still shown.');
    if (reviewResult.status === 'fulfilled') this.reviews.set(reviewResult.value);
    else this.reviewError.set('Could not load customer reviews. Please try again later.');
  }
}
