import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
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
          <nav class="breadcrumbs" aria-label="Breadcrumb"><a routerLink="/">Home</a><span>›</span><a routerLink="/services">Services</a><span>›</span><span aria-current="page">{{ currentService.name }}</span></nav>
          <div class="title-row"><app-page-header [title]="currentService.name" [subtitle]="currentService.company.name" /><div class="rating-line"><app-rating-stars [value]="currentService.rating.average" [showNumber]="true" /><span class="review-count">({{ currentService.rating.count }} reviews)</span></div></div>

          <section class="detail-hero">
            <div class="hero-main">
              @if ((currentService.images ?? []).length > 0) {
                <section class="gallery" aria-label="Service photos">
                  @for (image of currentService.images ?? []; track image) { <img [src]="image" [alt]="currentService.name" loading="lazy" /> }
                </section>
              } @else { <div class="image-placeholder">Service photos</div> }
              <p class="kind">{{ currentService.kind }}</p>
              <p>{{ currentService.description }}</p>
            </div>
            <aside class="book-box">
              <h2>Book this service</h2>
              <p class="booking-price">{{ currentService.pricing.basePrice }} {{ currentService.pricing.currency }} <small>/ {{ currentService.pricing.model }}</small></p>
              <p class="booking-fact">{{ currentService.kind }} service by {{ currentService.company.name }}</p>
              @if (currentService.status === 'published') {
                <a class="book-button" [routerLink]="['/services', currentService.id, 'book']">Book this service</a>
              } @else {
                <p class="unavailable" role="status">This service is not available.</p>
              }
            </aside>
          </section>

          <section class="content-section content-card">
            <h2>Packages</h2>
            @if ((currentService.packages ?? []).length > 0) {
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Package</th><th>Description</th><th>Includes</th><th>Price</th></tr></thead>
                  <tbody>
                    @for (servicePackage of currentService.packages ?? []; track servicePackage.id) {
                      <tr>
                        <th scope="row">{{ servicePackage.name }}</th>
                        <td>{{ servicePackage.description }}</td>
                        <td>{{ (servicePackage.includes ?? []).join(', ') }}</td>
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
            <div class="content-card">
              <h2>What is included</h2>
              <p>{{ currentService.scope }}</p>
            </div>
            <div class="content-card">
              <h2>Service locations</h2>
              @if ((currentService.coveredLocations ?? []).length > 0) {
                <ul>@for (location of currentService.coveredLocations ?? []; track location) { <li>{{ location }}</li> }</ul>
              } @else {
                <p>Ask the provider about available locations.</p>
              }
            </div>
          </section>

          <section class="content-section availability content-card">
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

          <section class="content-section reviews content-card">
            <h2>Customer reviews ({{ currentService.rating.count }})</h2>
            <div class="review-layout">
              <aside class="review-summary"><strong>{{ currentService.rating.average }}<small> / 5</small></strong><app-rating-stars [value]="currentService.rating.average" /><span>Based on {{ currentService.rating.count }} reviews</span></aside>
              <div class="review-list">
                @if (reviewError()) { <p class="review-error" role="status">{{ reviewError() }}</p> }
                @else if (reviews().length === 0) { <p>No reviews yet.</p> }
                @else {
                  @for (review of reviews(); track review.id) {
                    <article class="review-card"><div class="review-author"><strong>{{ review.user.displayName }}</strong><app-rating-stars [value]="review.rating" /><small>{{ review.createdAt | date: 'mediumDate' }}</small></div>@if (review.title) { <h3>{{ review.title }}</h3> }<p>{{ review.body }}</p></article>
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
    :host :is(h1,h2,h3) { color:#241b24; font-family:Georgia,'Times New Roman',serif; }
    :host :is(.hero-main,.book-box,.provider,.content-section,.review-card) { border-color:#e3d8d0; border-radius:1rem; background:#fffaf4; box-shadow:0 5px 18px rgb(36 27 36 / .08); }
    :host .book-button { background:#60344e!important; color:#fffaf4!important; }
    :host :is(h1,h2,h3) { font-family:Georgia,'Times New Roman',serif; color:#241b24; }
    :host :is(.provider,.review-card) { background:#fffaf4; border-radius:1rem; box-shadow:0 5px 18px rgb(38 27 35 / .1); }
    :host .book-button { background:#60344e!important; color:#fffaf4!important; }
    :host .book-button:hover { background:#f4be82!important; color:#241b24!important; }
    :host { --radius:1rem; --shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host :is(h1,h2,h3) { color:#241b24; font-family:Georgia,'Times New Roman',serif; }
    .provider,.review-card { border-radius:1rem; }
    .book-button { background:#60344e; color:#fffaf4; border-radius:.6rem; box-shadow:0 4px 12px rgb(96 52 78 / .18); }
    .book-button:hover { background:#f4be82; color:#241b24; }
    :host { display:block; background:var(--c-bg); color:var(--c-text); --c-bg:#faf5ee; --c-surface:#fffaf4; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; --c-accent-soft:#f3e6ee; --c-on-accent:#fff7ec; }
    :host { display: block; }
    .details-page { width: min(100% - 2 * var(--gutter), 72rem); margin-inline: auto; padding-block: var(--space-5); }
    .breadcrumbs { display:flex; flex-wrap:wrap; gap:.55rem; margin-block-end:var(--space-2); color:var(--c-muted); font-size:.9rem; }
    .breadcrumbs a { color:var(--c-accent); text-decoration:none; }
    .title-row { display:flex; align-items:center; justify-content:space-between; gap:var(--space-3); }
    .rating-line { display:flex; align-items:center; gap:var(--space-2); }
    .detail-hero { display:grid; grid-template-columns:minmax(0,1fr) minmax(17rem,20rem); gap:var(--space-4); margin-block:var(--space-4); align-items:stretch; }
    .hero-main { min-width:0; padding:var(--space-3); border:1px solid var(--c-border); border-radius:var(--radius); background:var(--c-surface); box-shadow:var(--shadow); }
    .gallery { display:grid; grid-template-columns:minmax(0,2fr) minmax(8rem,.9fr); grid-template-rows:repeat(2,minmax(7rem,1fr)); gap:var(--space-2); margin-block-end:var(--space-3); }
    .gallery img { width:100%; height:100%; min-height:7rem; object-fit:cover; border-radius:var(--radius); background:var(--c-bg); }
    .gallery img:first-child { grid-column:1; grid-row:1 / span 2; min-height:17rem; }
    .image-placeholder { display:grid; place-items:center; min-height:17rem; border-radius:var(--radius); background:#d8c0ad; color:#62525d; }
    .hero-main>p { margin-block:.5rem; }
    .intro, .provider, .reviews-heading, .review-author { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); }
    .book-box { align-self:start; padding:0 var(--space-4) var(--space-4); border:1px solid var(--c-border); border-radius:var(--radius); background:var(--c-surface); box-shadow:var(--shadow); overflow:hidden; }
    .book-box h2 { margin:0 calc(-1 * var(--space-4)) var(--space-3); padding:var(--space-3) var(--space-4); background:#60344e; color:#fffaf4; font:700 1.3rem Georgia,'Times New Roman',serif; }
    .booking-price { color:#60344e; font:700 1.7rem Georgia,'Times New Roman',serif; }
    .booking-price small { color:var(--c-muted); font:400 1rem system-ui,sans-serif; }
    .booking-fact { padding-block:var(--space-2); border-block:1px solid var(--c-border); color:var(--c-muted); }
    .kind { color: var(--c-muted); text-transform: capitalize; }
    .review-count { margin-inline-start: var(--space-2); color: var(--c-muted); }
    .book-button { display:flex; justify-content:center; padding: var(--space-3) var(--space-4); border-radius: .65rem; background: #60344e; color: #fffaf4; text-decoration: none; font-weight: 700; }
    .unavailable { color: var(--c-danger); font-weight: 700; }
    .content-section { margin-block: var(--space-4); }
    .content-card { padding:var(--space-4); border:1px solid var(--c-border); border-radius:1rem; background:linear-gradient(145deg,#fffaf4,#f8eee6); box-shadow:var(--shadow); }
    .content-section h2 { margin-block-start: 0; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: var(--space-3); border: 1px solid var(--c-border); text-align: start; vertical-align: top; }
    thead { background: var(--c-bg); }
    .two-column { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
    .provider { padding: var(--space-4); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    .provider h2, .provider p { margin-block: var(--space-1); }
    .reviews-heading h2 { margin-block-end: var(--space-2); }
    .review-card { padding-block: var(--space-3); border-block-start: 1px solid var(--c-border); }
    .reviews>h2 { padding-block-end:var(--space-2); border-block-end:1px solid var(--c-border); }
    .review-layout { display:grid; grid-template-columns:minmax(12rem,.7fr) minmax(0,2fr); gap:var(--space-4); }
    .review-summary { display:grid; align-content:center; justify-items:center; gap:.35rem; padding:var(--space-3); border-inline-end:1px solid var(--c-border); text-align:center; }
    .review-summary>strong { font-size:2rem; }
    .review-summary>span { color:var(--c-muted); }
    .review-list { min-width:0; }
    :host .review-card { border:0; border-block-end:1px solid var(--c-border); border-radius:0; background:transparent; box-shadow:none; }
    .review-author { justify-content:flex-start; flex-wrap:wrap; gap:var(--space-2); }
    .review-author small { margin-inline-start:auto; color:var(--c-muted); }
    .review-card h3 { margin-block:var(--space-2); }
    .review-card p { margin-block:var(--space-2); }
    .review-card small, .review-error { color: var(--c-muted); }
    @media (max-width: 42rem) { .detail-hero { grid-template-columns:1fr; } .two-column,.review-layout { grid-template-columns:1fr; } .title-row { align-items:flex-start; flex-direction:column; } .review-summary { border-inline-end:0; border-block-end:1px solid var(--c-border); } .gallery { grid-template-columns:minmax(0,2fr) minmax(5rem,.9fr); grid-template-rows:repeat(2,minmax(5rem,1fr)); } .gallery img:first-child { min-height:12rem; } .provider { align-items:flex-start; flex-direction:column; } }
    /* VELORA look (design layer): later rules win over the older ones above */
    .details-page { width: min(100% - 2 * var(--gutter), var(--width-content)); }
    :host h1 { color: var(--c-accent); font-family: var(--font-heading); font-size: clamp(1.9rem, 3.4vw, 2.75rem); font-weight: 400; }
    :host :is(h2, h3) { color: var(--c-heading); font-family: var(--font-heading); font-weight: 400; }
    :host .breadcrumbs a { text-decoration: underline; }
    :host :is(.book-box, .content-card, .provider, .hero-main) { border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface) !important; box-shadow: none; }
    /* the booking card has no coloured title bar: a plain serif heading */
    :host .book-box h2 { margin: 0 0 var(--space-3); padding: var(--space-3) 0 0; background: transparent !important; color: var(--c-heading) !important; font-size: 1.25rem; font-weight: 400; }
    :host .booking-price strong { color: var(--c-accent); font-family: var(--font-heading); font-weight: 400; }
    :host .book-button { min-block-size: 3.25rem; border: 0; border-radius: var(--radius) !important; background: var(--c-accent) !important; color: var(--c-on-accent) !important; box-shadow: none; font-weight: 700; }
    :host .book-button:hover { background: var(--c-gold) !important; color: var(--c-on-gold) !important; }
    :host :is(.gallery img, .image-placeholder) { border-radius: var(--radius-xl); }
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
  private requestNumber = 0;

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      void this.loadDetails(params.get('id'));
    });
  }

  async loadDetails(serviceId = this.route.snapshot.paramMap.get('id')): Promise<void> {
    const request = ++this.requestNumber;
    this.loading.set(true);
    this.error.set('');
    this.reviewError.set('');
    this.service.set(null);
    this.reviews.set([]);
    if (!serviceId) {
      this.error.set('A service was not specified.');
      this.loading.set(false);
      return;
    }

    try {
      const service = await this.getService(serviceId);
      if (request !== this.requestNumber) return;
      this.service.set(service);
      this.loading.set(false);
      void this.loadReviews(serviceId, request);
    } catch {
      if (request !== this.requestNumber) return;
      this.error.set('Could not load this service. Please try again.');
      this.service.set(null);
    } finally {
      if (request === this.requestNumber) this.loading.set(false);
    }
  }

  private async loadReviews(serviceId: string, request: number): Promise<void> {
    try {
      const reviews = await firstValueFrom(this.reviewsRepository.list({ targetId: serviceId, targetType: 'service', status: 'visible' }).pipe(timeout({ first: 10000 })));
      if (request === this.requestNumber) this.reviews.set(reviews);
    } catch {
      if (request === this.requestNumber) {
        this.reviews.set([]);
        this.reviewError.set('Reviews could not be loaded.');
      }
    }
  }

  private async getService(serviceId: string): Promise<Service> {
    try {
      return await firstValueFrom(this.servicesRepository.get(serviceId).pipe(timeout({ first: 10000 })));
    } catch {
      const services = await firstValueFrom(this.servicesRepository.list({ id: serviceId }).pipe(timeout({ first: 10000 })));
      const service = services.find((item) => item.id === serviceId);
      if (!service) throw new Error('Service not found');
      return service;
    }
  }
}
