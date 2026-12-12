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
import { RatingStarsComponent } from '@shared/ui/rating-stars.component';

@Component({
  selector: 'app-service-details-page',
  imports: [DatePipe, RouterLink, DataStateComponent, RatingStarsComponent],
  template: `
    <main class="details-page">
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!service()" emptyTitle="Service not found" (retry)="loadDetails()">
        @if (service(); as currentService) {
          <nav class="breadcrumbs" aria-label="Breadcrumb"><a routerLink="/">Home</a><span>›</span><a routerLink="/services">Services</a><span>›</span><span aria-current="page">{{ currentService.name }}</span></nav>

          <header class="title-row">
            <div class="title-block">
              <span class="kind-pill">{{ currentService.kind }}</span>
              <h1>{{ currentService.name }}</h1>
              <a class="by-line" [routerLink]="['/companies', currentService.companyId]">
                <span class="avatar" aria-hidden="true">{{ initials(currentService.company.name) }}</span>
                {{ currentService.company.name }}
              </a>
            </div>
            <div class="rating-line"><app-rating-stars [value]="currentService.rating.average" [showNumber]="true" /><span class="review-count">({{ currentService.rating.count }} reviews)</span></div>
          </header>

          <div class="detail-hero">
            <div class="main-column">
              @if ((currentService.images ?? []).length > 0) {
                <section class="gallery" [class.single]="(currentService.images ?? []).length === 1" aria-label="Service photos">
                  @for (image of (currentService.images ?? []).slice(0, 3); track image) { <img [src]="image" [alt]="currentService.name" loading="lazy" /> }
                </section>
              } @else { <div class="image-placeholder">Service photos</div> }

              <ul class="fact-row" aria-label="Quick facts">
                <li><span>Type</span><strong>{{ currentService.kind }}</strong></li>
                <li><span>Pricing</span><strong>{{ currentService.pricing.model }}</strong></li>
                <li class="wide"><span>Available</span><strong>{{ currentService.availability.from | date: 'MMM d, y' }} – {{ currentService.availability.to | date: 'MMM d, y' }}</strong></li>
                <li><span>Areas</span><strong>{{ (currentService.coveredLocations ?? []).length || 'Ask' }}</strong></li>
              </ul>

              <div class="pair">
              <section class="block">
                <h2>About this service</h2>
                <p>{{ currentService.description }}</p>
              </section>

              <section class="block">
                <h2>What is included</h2>
                <p class="scope"><span class="tick" aria-hidden="true">✓</span><span>{{ currentService.scope }}</span></p>
              </section>
              </div>

              <section class="block">
                <h2>Packages</h2>
                @if ((currentService.packages ?? []).length > 0) {
                  <div class="package-grid">
                    @for (servicePackage of currentService.packages ?? []; track servicePackage.id) {
                      <article class="package-card">
                        <header class="package-head">
                          <h3>{{ servicePackage.name }}</h3>
                          <p class="package-price">{{ servicePackage.price }} <small>{{ currentService.pricing.currency }}</small></p>
                        </header>
                        <p class="package-text">{{ servicePackage.description }}</p>
                        @if ((servicePackage.includes ?? []).length > 0) {
                          <ul class="includes">@for (item of servicePackage.includes ?? []; track item) { <li>{{ item }}</li> }</ul>
                        }
                      </article>
                    }
                  </div>
                } @else {
                  <p class="muted">Contact the provider for package and pricing details.</p>
                }
              </section>

              <div class="pair">
              <section class="block">
                <h2>Service locations</h2>
                @if ((currentService.coveredLocations ?? []).length > 0) {
                  <ul class="pills">@for (location of currentService.coveredLocations ?? []; track location) { <li>{{ location }}</li> }</ul>
                } @else {
                  <p class="muted">Ask the provider about available locations.</p>
                }
              </section>

              <section class="block availability">
                <h2>Availability</h2>
                <div class="date-tiles">
                  <div><span>From</span><strong>{{ currentService.availability.from | date: 'MMM d, y' }}</strong></div>
                  <div><span>Until</span><strong>{{ currentService.availability.to | date: 'MMM d, y' }}</strong></div>
                </div>
                @if (currentService.availability.blockedDates?.length) {
                  <p class="muted">Not available on:</p>
                  <ul class="pills blocked">@for (day of currentService.availability.blockedDates ?? []; track day) { <li>{{ day | date: 'MMM d, y' }}</li> }</ul>
                }
              </section>
              </div>

              <section class="block reviews">
                <h2>Customer reviews ({{ currentService.rating.count }})</h2>
                <div class="review-layout">
                  <aside class="review-summary"><strong>{{ currentService.rating.average }}<small> / 5</small></strong><app-rating-stars [value]="currentService.rating.average" /><span>Based on {{ currentService.rating.count }} reviews</span></aside>
                  <div class="review-list">
                    @if (reviewError()) { <p class="review-error" role="status">{{ reviewError() }}</p> }
                    @else if (reviews().length === 0) { <p class="empty-note">No written reviews to show yet.</p> }
                    @else {
                      @for (review of reviews(); track review.id) {
                        <article class="review-card"><div class="review-author"><strong>{{ review.user.displayName }}</strong><app-rating-stars [value]="review.rating" /><small>{{ review.createdAt | date: 'mediumDate' }}</small></div>@if (review.title) { <h3>{{ review.title }}</h3> }<p>{{ review.body }}</p></article>
                      }
                    }
                  </div>
                </div>
              </section>
            </div>

            <aside class="book-box">
              <p class="from-label">Starting from</p>
              <p class="booking-price">{{ currentService.pricing.basePrice }} <small>{{ currentService.pricing.currency }} / {{ currentService.pricing.model }}</small></p>
              <ul class="book-facts">
                <li><span>Provider</span><strong>{{ currentService.company.name }}</strong></li>
                <li><span>Available</span><strong>{{ currentService.availability.from }} → {{ currentService.availability.to }}</strong></li>
                <li><span>Rating</span><strong>★ {{ currentService.rating.average }} ({{ currentService.rating.count }})</strong></li>
              </ul>
              @if (currentService.status === 'published') {
                <a class="book-button" [routerLink]="['/services', currentService.id, 'book']">Book this service</a>
                <p class="book-note">You will confirm the date and details in the next step.</p>
              } @else {
                <p class="unavailable" role="status">This service is not available.</p>
              }
              <a class="company-link" [routerLink]="['/companies', currentService.companyId]">View {{ currentService.company.name }} →</a>
            </aside>
          </div>
        }
      </app-data-state>
    </main>

  `,
  styles: `
    :host { display:block; background:var(--c-bg); color:var(--c-text); }
    :host :is(h1,h2,h3) { font-family:var(--font-heading); font-weight:400; color:var(--c-heading); margin:0; }
    .details-page { width:min(100% - 2rem,72rem); margin-inline:auto; padding-block:2rem 4rem; }
    .breadcrumbs { display:flex; flex-wrap:wrap; gap:.5rem; margin-block-end:1.25rem; color:var(--c-muted); font-size:var(--fs-md); }
    .breadcrumbs a { color:var(--c-muted); text-decoration:none; }
    .breadcrumbs a:hover { color:var(--c-accent); }
    .title-row { display:flex; align-items:flex-end; justify-content:space-between; gap:1.5rem; margin-block-end:1.5rem; }
    .title-block { display:grid; gap:.6rem; justify-items:start; }
    .kind-pill { padding:.25rem .8rem; border-radius:var(--radius-pill); background:var(--c-gold); color:var(--c-text); font-size:var(--fs-xs); font-weight:700; letter-spacing:.08em; text-transform:uppercase; }
    h1 { font-size:clamp(2rem,4vw,2.8rem); line-height:1.1; }
    .by-line { display:inline-flex; align-items:center; gap:.55rem; color:var(--c-muted); text-decoration:none; font-weight:600; }
    .by-line:hover { color:var(--c-accent); }
    .avatar { display:grid; place-items:center; inline-size:2rem; block-size:2rem; border-radius:50%; background:var(--c-accent); color:#fff7ec; font-size:var(--fs-xs); font-weight:700; }
    .rating-line { display:flex; align-items:center; gap:.5rem; padding:.5rem 1rem; border:1px solid var(--c-border); border-radius:var(--radius-pill); background:var(--c-surface); }
    .review-count { color:var(--c-muted); font-size:var(--fs-md); }
    .detail-hero { display:grid; grid-template-columns:minmax(0,1fr) 22rem; gap:2.5rem; align-items:start; }
    .main-column { display:grid; gap:1.5rem; min-inline-size:0; }
    .gallery { display:grid; grid-template-columns:2fr 1fr; grid-template-rows:repeat(2,13rem); gap:.75rem; }
    .gallery img { inline-size:100%; block-size:100%; object-fit:cover; border-radius:var(--radius-lg); background:var(--c-surface-2); }
    .gallery img:first-child { grid-row:1 / span 2; border-radius:var(--radius-xl); }
    .gallery.single { grid-template-columns:1fr; grid-template-rows:26rem; }
    .gallery.single img:first-child { grid-row:auto; }
    .image-placeholder { display:grid; place-items:center; block-size:20rem; border-radius:var(--radius-xl); background:var(--c-surface-2); color:var(--c-muted); }
    .fact-row { display:grid; grid-template-columns:1fr 1fr 1.8fr .7fr; gap:.75rem; margin:0; padding:0; list-style:none; }
    .fact-row li { display:grid; gap:.35rem; align-content:start; padding:1rem 1.1rem; border-radius:var(--radius-lg); background:var(--c-surface-2); }
    .fact-row span, .book-facts span, .date-tiles span { color:var(--c-muted); font-size:var(--fs-xs); letter-spacing:.08em; text-transform:uppercase; }
    .fact-row strong { font-size:var(--fs-md); line-height:1.3; text-transform:capitalize; }
    .pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1.5rem; align-items:stretch; }
    .pair>.block { align-content:start; }
    .block { display:grid; gap:1.1rem; padding:1.5rem 1.6rem; border:1px solid var(--c-border); border-radius:var(--radius-xl); background:var(--c-surface); }
    .block h2 { padding-block-end:1rem; border-block-end:1px solid var(--c-border); font-size:var(--fs-xl); }
    .block p { margin:0; line-height:1.7; }
    .muted { color:var(--c-muted); }
    .scope { display:flex; gap:.8rem; align-items:flex-start; }
    .tick { display:grid; place-items:center; flex:none; inline-size:1.5rem; block-size:1.5rem; margin-block-start:.1rem; border-radius:50%; background:#e6f2ea; color:#2f7a4b; font-size:var(--fs-sm); font-weight:700; }
    .package-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(15rem,1fr)); gap:1rem; }
    .package-card { display:grid; gap:1rem; align-content:start; padding:1.4rem; border:1px solid var(--c-border); border-radius:var(--radius-lg); background:var(--c-bg); }
    .package-head { display:flex; align-items:baseline; justify-content:space-between; gap:1rem; padding-block-end:1rem; border-block-end:1px dashed var(--c-border); }
    .package-card h3 { font-size:var(--fs-lg); }
    .package-price { margin:0; color:var(--c-accent); font:400 1.6rem/1 var(--font-heading); white-space:nowrap; }
    .package-price small { color:var(--c-muted); font:400 .8rem var(--font); }
    .block .package-text { color:var(--c-muted); font-size:var(--fs-md); }
    .includes { display:grid; gap:.55rem; margin:0; padding:0; list-style:none; font-size:var(--fs-md); }
    .includes li::before { content:'✓'; margin-inline-end:.6rem; color:#2f7a4b; font-weight:700; }
    .pills { display:flex; flex-wrap:wrap; gap:.6rem; margin:0; padding:0; list-style:none; }
    .pills li { padding:.5rem 1.1rem; border:1px solid var(--c-border); border-radius:var(--radius-pill); background:var(--c-bg); font-size:var(--fs-md); }
    .pills.blocked li { border-color:#e8c9c9; background:#fbeeee; color:#8a3b3b; }
    .date-tiles { display:grid; grid-template-columns:1fr 1fr; gap:.6rem; }
    .date-tiles div { display:grid; gap:.3rem; padding:1rem 1.2rem; border-radius:var(--radius-lg); background:var(--c-surface-2); }
    .date-tiles strong { font:400 1.1rem var(--font-heading); color:var(--c-heading); }
    .empty-note { padding:1.25rem; border:1px dashed var(--c-border); border-radius:var(--radius-lg); color:var(--c-muted); text-align:center; }
    .book-box { position:sticky; inset-block-start:7.8rem; display:grid; gap:1rem; padding:1.75rem; border:1px solid var(--c-border); border-radius:var(--radius-xl); background:var(--c-surface); }
    .from-label { margin:0; color:var(--c-muted); font-size:var(--fs-xs); letter-spacing:.08em; text-transform:uppercase; }
    .booking-price { margin:0; color:var(--c-heading); font:400 2.6rem/1 var(--font-heading); }
    .booking-price small { color:var(--c-muted); font:400 .9rem var(--font); }
    .book-facts { display:grid; gap:.1rem; margin:0; padding:0; list-style:none; border-block-start:1px solid var(--c-border); }
    .book-facts li { display:flex; justify-content:space-between; gap:1rem; padding-block:.75rem; border-block-end:1px solid var(--c-border); }
    .book-facts strong { font-size:var(--fs-md); text-align:end; }
    .book-button { display:flex; justify-content:center; padding:.95rem 1.25rem; border-radius:var(--radius); background:var(--c-accent); color:#fff7ec; font-weight:700; text-decoration:none; }
    .book-button:hover { background:#4d2a3f; }
    .book-note { margin:0; color:var(--c-muted); font-size:var(--fs-sm); text-align:center; }
    .company-link { color:var(--c-accent); font-weight:600; text-align:center; text-decoration:none; }
    .unavailable { margin:0; color:var(--c-danger); font-weight:700; }
    .review-layout { display:grid; grid-template-columns:12rem minmax(0,1fr); gap:2rem; }
    .review-summary { display:grid; align-content:start; justify-items:center; gap:.35rem; padding:1.25rem; border-radius:var(--radius-lg); background:var(--c-surface-2); text-align:center; }
    .review-summary>strong { font:400 2.6rem var(--font-heading); color:var(--c-heading); }
    .review-summary small { font-size:var(--fs-md); color:var(--c-muted); }
    .review-summary>span { color:var(--c-muted); font-size:var(--fs-sm); }
    .review-card { padding-block:1rem; border-block-end:1px solid var(--c-border); }
    .review-card:first-child { padding-block-start:0; }
    .review-author { display:flex; flex-wrap:wrap; align-items:center; gap:.6rem; }
    .review-author small { margin-inline-start:auto; color:var(--c-muted); }
    .review-card h3 { margin-block:.5rem 0; font-size:var(--fs-lg); }
    .review-card p { margin-block:.4rem 0; }
    .review-error { color:var(--c-muted); }
    @media (max-width:48rem) { .pair { grid-template-columns:1fr; } }
    @media (max-width:60rem) { .detail-hero { grid-template-columns:1fr; } .book-box { position:static; order:-1; } .fact-row { grid-template-columns:repeat(2,minmax(0,1fr)); } .fact-row .wide { grid-column:1 / -1; } }
    @media (max-width:42rem) { .title-row { align-items:flex-start; flex-direction:column; } .review-layout, .date-tiles { grid-template-columns:1fr; } .block { padding:1.4rem 1.25rem; } .gallery { grid-template-columns:1fr 1fr; grid-template-rows:12rem 6rem; } .gallery img:first-child { grid-column:1 / -1; grid-row:auto; } .gallery.single { grid-template-rows:14rem; } }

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

  /** Two letters of the provider name for the small round avatar. */
  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('');
  }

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
