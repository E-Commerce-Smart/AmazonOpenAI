import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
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
          <app-page-header [title]="currentOffer.name" [subtitle]="currentOffer.company.name" />
          <section class="hero">
            @if (currentOffer.images[0]) { <img [src]="currentOffer.images[0]" [alt]="currentOffer.name" /> }
            @else { <div class="image-placeholder">Catering</div> }
            <div class="hero-content">
              <p class="kind">{{ currentOffer.kind }}</p>
              <p>{{ currentOffer.description }}</p>
              <app-rating-stars [value]="currentOffer.rating.average" [showNumber]="true" />
              <p class="price">{{ currentOffer.pricePerPerson }} per person · minimum {{ currentOffer.minimumOrderGuests }} guests</p>
              @if (currentOffer.status === 'published') {
                <a class="book-button" [routerLink]="['/catering', currentOffer.id, 'book']">Book catering</a>
              } @else { <p class="unavailable" role="status">This catering offer is not available.</p> }
            </div>
          </section>

          <section class="content-section">
            <h2>Menu</h2>
            @if (currentOffer.menu.length === 0) { <p>Menu details are available from the caterer.</p> }
            @else {
              <div class="menu-grid">
                @for (menuItem of currentOffer.menu; track menuItem.name) {
                  <article class="menu-item">
                    <h3>{{ menuItem.name }}</h3>
                    <p>{{ menuItem.description }}</p>
                    @if (menuItem.dietaryTags.length) {
                      <ul class="tags">@for (tag of menuItem.dietaryTags; track tag) { <li>{{ tag }}</li> }</ul>
                    }
                  </article>
                }
              </div>
            }
          </section>

          <section class="content-section">
            <h2>Packages</h2>
            @if (currentOffer.packages.length) {
              <div class="package-grid">
                @for (package of currentOffer.packages; track package.id) {
                  <article class="package-card">
                    <h3>{{ package.name }}</h3>
                    <p class="price">{{ package.pricePerPerson }} per person</p>
                    <ul>@for (item of package.items; track item) { <li>{{ item }}</li> }</ul>
                  </article>
                }
              </div>
            } @else { <p>Contact the caterer for package details.</p> }
          </section>

          <section class="content-section availability">
            <h2>Availability</h2>
            <p>Available from {{ currentOffer.availability.from }} to {{ currentOffer.availability.to }}.</p>
            @if (currentOffer.availability.blockedDates?.length) {
              <p>Unavailable dates: {{ currentOffer.availability.blockedDates?.join(', ') }}</p>
            }
            @if (bookedDates().length) { <p>Already booked: {{ bookedDates().join(', ') }}</p> }
            <p>Minimum notice: {{ currentOffer.leadTimeHours }} hours.</p>
          </section>

          <section class="content-section reviews">
            <h2>Customer reviews</h2>
            @if (reviewError()) { <p role="status">{{ reviewError() }}</p> }
            @else if (reviews().length === 0) { <p>No reviews yet.</p> }
            @else {
              @for (review of reviews(); track review.id) {
                <article class="review-card">
                  <div><strong>{{ review.user.displayName }}</strong><app-rating-stars [value]="review.rating" /></div>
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
    .catering-details-page { width: min(100% - 2rem, 72rem); margin-inline: auto; padding-block: var(--space-5); }
    .hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(16rem, 1fr); gap: var(--space-4); margin-block: var(--space-4); align-items: center; }
    .hero img, .image-placeholder { width: 100%; min-height: 18rem; object-fit: cover; border-radius: var(--radius); background: var(--c-bg); }
    .image-placeholder { display: grid; place-items: center; color: var(--c-muted); }
    .hero-content { display: grid; gap: var(--space-2); }
    .hero-content p { margin: 0; }
    .kind { color: var(--c-muted); text-transform: capitalize; }
    .price { font-weight: 700; }
    .book-button { justify-self: start; padding: var(--space-3) var(--space-4); border-radius: var(--radius); background: var(--c-accent); color: white; text-decoration: none; font-weight: 700; }
    .unavailable { color: var(--c-danger); font-weight: 700; }
    .content-section { margin-block: var(--space-5); }
    .content-section h2 { margin-block-start: 0; }
    .menu-grid, .package-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--space-3); }
    .menu-item, .package-card { padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .menu-item h3, .package-card h3 { margin-block-start: 0; }
    .tags { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .tags li { padding: var(--space-1) var(--space-2); border-radius: var(--radius); background: var(--c-bg); }
    .review-card { padding-block: var(--space-3); border-block-start: 1px solid var(--c-border); }
    .review-card h3, .review-card p { margin-block: var(--space-2); }
    .review-card small { color: var(--c-muted); }
    @media (max-width: 40rem) { .hero { grid-template-columns: 1fr; } }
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

  constructor() { void this.loadDetails(); }

  async loadDetails(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.reviewError.set('');
    const offerId = this.route.snapshot.paramMap.get('id');
    if (!offerId) {
      this.error.set('A catering offer was not specified.');
      this.loading.set(false);
      return;
    }
    try {
      const offer = await firstValueFrom(this.cateringRepository.get(offerId));
      this.offer.set(offer);
      const [bookings, reviews] = await Promise.all([
        firstValueFrom(this.bookingsRepository.list({ kind: 'catering', refId: offerId, status: 'accepted' })),
        firstValueFrom(this.reviewsRepository.list({ targetId: offerId, targetType: 'catering', status: 'visible' })),
      ]);
      this.bookedDates.set(bookings.map((booking: Booking) => booking.date));
      this.reviews.set(reviews);
    } catch {
      this.error.set('Could not load this catering offer. Please try again.');
      this.offer.set(null);
    } finally { this.loading.set(false); }
  }
}
