import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ServicesRepository } from '@data/repositories/services.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import type { Service } from '@data/models/service.model';
import type { Review } from '@data/models/review.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { RatingStarsComponent } from '@shared/ui/rating-stars.component';

@Component({
  selector: 'app-service-details-page',
  imports: [DatePipe, RouterLink, DataStateComponent, PageHeaderComponent, RatingStarsComponent],
  template: `
    <main class="details-page">
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!service()" emptyTitle="Service not found" (retry)="loadDetails()">
        @if (service(); as currentService) {
          <app-page-header [title]="currentService.name" [subtitle]="currentService.company.name" />

          @if (currentService.images.length > 0) {
            <section class="gallery" aria-label="Service photos">
              @for (image of currentService.images; track image) {
                <img [src]="image" [alt]="currentService.name" loading="lazy" />
              }
            </section>
          }

          <section class="intro">
            <div>
              <p class="kind">{{ currentService.kind }}</p>
              <p>{{ currentService.description }}</p>
              <app-rating-stars [value]="currentService.rating.average" [showNumber]="true" />
              <span class="review-count">({{ currentService.rating.count }} reviews)</span>
            </div>
            <div class="book-box">
              @if (currentService.status === 'published') {
                <a class="book-button" [routerLink]="['/services', currentService.id, 'book']">Book this service</a>
              } @else {
                <p class="unavailable" role="status">This service is not available.</p>
              }
            </div>
          </section>

          <section class="content-section">
            <h2>Packages</h2>
            @if (currentService.packages.length > 0) {
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Package</th><th>Description</th><th>Includes</th><th>Price</th></tr></thead>
                  <tbody>
                    @for (servicePackage of currentService.packages; track servicePackage.id) {
                      <tr>
                        <th scope="row">{{ servicePackage.name }}</th>
                        <td>{{ servicePackage.description }}</td>
                        <td>{{ servicePackage.includes.join(', ') }}</td>
                        <td>{{ servicePackage.price }} {{ currentService.pricing.currency }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p>Contact the provider for package and pricing details.</p>
            }
          </section>

          <section class="content-section two-column">
            <div>
              <h2>What is included</h2>
              <p>{{ currentService.scope }}</p>
            </div>
            <div>
              <h2>Service locations</h2>
              @if (currentService.coveredLocations.length > 0) {
                <ul>@for (location of currentService.coveredLocations; track location) { <li>{{ location }}</li> }</ul>
              } @else {
                <p>Ask the provider about available locations.</p>
              }
            </div>
          </section>

          <section class="content-section availability">
            <h2>Availability</h2>
            <p>Available from {{ currentService.availability.from }} to {{ currentService.availability.to }}.</p>
            @if (currentService.availability.blockedDates?.length) {
              <p>Unavailable dates: {{ currentService.availability.blockedDates?.join(', ') }}</p>
            }
          </section>

          <section class="provider content-section">
            <div>
              <h2>Provided by {{ currentService.company.name }}</h2>
              <p>{{ currentService.pricing.model }} · from {{ currentService.pricing.basePrice }} {{ currentService.pricing.currency }}</p>
            </div>
            <a [routerLink]="['/companies', currentService.companyId]">View company</a>
          </section>

          <section class="content-section reviews">
            <div class="reviews-heading">
              <div><h2>Customer reviews</h2><app-rating-stars [value]="currentService.rating.average" [showNumber]="true" /></div>
              <span>{{ reviews().length }} shown</span>
            </div>
            @if (reviewError()) {
              <p class="review-error" role="status">{{ reviewError() }}</p>
            } @else if (reviews().length === 0) {
              <p>No reviews yet.</p>
            } @else {
              @for (review of reviews(); track review.id) {
                <article class="review-card">
                  <div class="review-author"><strong>{{ review.user.displayName }}</strong><app-rating-stars [value]="review.rating" /></div>
                  @if (review.title) { <h3>{{ review.title }}</h3> }
                  <p>{{ review.body }}</p>
                  <small>{{ review.createdAt | date: 'mediumDate' }}</small>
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
    .details-page { width: min(100% - 2rem, 72rem); margin-inline: auto; padding-block: var(--space-5); }
    .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--space-2); margin-block: var(--space-4); }
    .gallery img { width: 100%; height: 16rem; object-fit: cover; border-radius: var(--radius); background: var(--c-bg); }
    .intro, .provider, .reviews-heading, .review-author { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); }
    .intro { padding-block: var(--space-4); border-block-end: 1px solid var(--c-border); }
    .intro p { margin-block: var(--space-2); }
    .kind { color: var(--c-muted); text-transform: capitalize; }
    .review-count { margin-inline-start: var(--space-2); color: var(--c-muted); }
    .book-box { flex: 0 0 auto; }
    .book-button { display: inline-block; padding: var(--space-3) var(--space-4); border-radius: var(--radius); background: var(--c-accent); color: white; text-decoration: none; font-weight: 700; }
    .unavailable { color: var(--c-danger); font-weight: 700; }
    .content-section { margin-block: var(--space-5); }
    .content-section h2 { margin-block-start: 0; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: var(--space-3); border: 1px solid var(--c-border); text-align: start; vertical-align: top; }
    thead { background: var(--c-bg); }
    .two-column { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
    .provider { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .provider h2, .provider p { margin-block: var(--space-1); }
    .reviews-heading h2 { margin-block-end: var(--space-2); }
    .review-card { padding-block: var(--space-3); border-block-start: 1px solid var(--c-border); }
    .review-card h3, .review-card p { margin-block: var(--space-2); }
    .review-card small, .review-error { color: var(--c-muted); }
    @media (max-width: 40rem) { .intro, .provider { align-items: flex-start; flex-direction: column; } .two-column { grid-template-columns: 1fr; } }
  `,
})
export class ServiceDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly servicesRepository = inject(ServicesRepository);
  private readonly reviewsRepository = inject(ReviewsRepository);

  readonly service = signal<Service | null>(null);
  readonly reviews = signal<Review[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly reviewError = signal('');

  constructor() { void this.loadDetails(); }

  async loadDetails(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.reviewError.set('');
    const serviceId = this.route.snapshot.paramMap.get('id');
    if (!serviceId) {
      this.error.set('A service was not specified.');
      this.loading.set(false);
      return;
    }

    try {
      const service = await firstValueFrom(this.servicesRepository.get(serviceId));
      this.service.set(service);
      try {
        const reviews = await firstValueFrom(this.reviewsRepository.list({ targetId: serviceId, targetType: 'service', status: 'visible' }));
        this.reviews.set(reviews);
      } catch {
        this.reviews.set([]);
        this.reviewError.set('Reviews could not be loaded.');
      }
    } catch {
      this.error.set('Could not load this service. Please try again.');
      this.service.set(null);
    } finally {
      this.loading.set(false);
    }
  }
}
