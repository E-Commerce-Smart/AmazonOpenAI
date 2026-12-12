import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import type { Company } from '@data/models/company.model';
import type { Review } from '@data/models/review.model';
import type { Rental } from '@data/models/rental.model';
import type { Booking } from '@data/models/booking.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { RatingStarsComponent } from '@shared/ui/rating-stars.component';

@Component({
  selector: 'app-supplier-score-page',
  imports: [DataStateComponent, PageHeaderComponent, RatingStarsComponent],
  template: `
    <main class="score-page">
      <app-page-header title="Supplier performance" subtitle="A clear view of supplier quality and reliability." />
      <app-data-state [loading]="loading()" [error]="error()" [empty]="companies().length === 0" emptyTitle="No supplier scores yet" (retry)="loadScores()">
        <section class="supplier-grid">
          @for (company of companies(); track company.id) {
            <article class="supplier-card">
              <header><div>@if (company.logoUrl) { <img [src]="company.logoUrl" [alt]="company.name" /> }<div><h2>{{ company.name }}</h2><p>{{ company.location.city }}</p></div></div><strong class="overall">{{ score(company) }}<small>/100</small></strong></header>
              <div class="rating"><app-rating-stars [value]="company.rating.average" [showNumber]="true" /><span>{{ company.rating.count }} reviews</span></div>
              <div class="score-row"><span>Quality</span><progress [value]="qualityScore(company)" max="100"></progress><strong>{{ qualityScore(company) }}%</strong></div>
              <div class="score-row"><span>Punctuality</span><progress [value]="company.score?.punctuality ?? punctuality(company.id)" max="100"></progress><strong>{{ company.score?.punctuality ?? punctuality(company.id) }}%</strong></div>
              <div class="score-row"><span>Completion</span><progress [value]="company.score?.completionRate ?? completion(company.id)" max="100"></progress><strong>{{ company.score?.completionRate ?? completion(company.id) }}%</strong></div>
              <div class="score-row"><span>Pricing clarity</span><progress [value]="company.score?.pricingTransparency ?? 0" max="100"></progress><strong>{{ company.score?.pricingTransparency ?? 0 }}%</strong></div>
            </article>
          }
        </section>
      </app-data-state>
    </main>
  `,
  styles: `
    :host :is(h1,h2,h3) { color:var(--c-text); font-family:var(--font-heading); }
    :host .supplier-card { border-color:var(--c-border); border-radius:var(--radius-lg); background:var(--c-surface); box-shadow:0 5px 18px rgb(36 27 36 / .08); }
    :host :is(h1,h2,h3) { font-family:var(--font-heading); color:var(--c-text); }
    :host .supplier-card { background:var(--c-surface); border-radius:var(--radius-lg); box-shadow:0 5px 18px rgb(38 27 35 / .1); }
    :host { --radius:1rem; --shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host :is(h1,h2,h3) { color:var(--c-text); font-family:var(--font-heading); }
    .supplier-card { border-radius:var(--radius-lg); box-shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host { display:block; background:var(--c-bg); color:var(--c-text); --c-bg:#faf5ee; --c-surface:#fffaf4; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; --c-accent-soft:#f3e6ee; --c-on-accent:#fff7ec; }
    :host { display:block; } .score-page { width:min(100% - 2rem, 72rem); margin-inline:auto; padding-block:var(--space-5); }
    .supplier-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr)); gap:var(--space-4); }
    .supplier-card { padding:var(--space-4); border:1px solid var(--c-border); border-radius:var(--radius); background:var(--c-surface); }
    header,header>div,.rating,.score-row { display:flex; align-items:center; gap:var(--space-3); } header { justify-content:space-between; } header>div { min-width:0; }
    header img { width:3rem; height:3rem; object-fit:cover; border-radius:50%; } h2,p { margin-block:var(--space-1); } header p,.rating span { color:var(--c-muted); }
    .overall { color:var(--c-accent); font-size:var(--fs-xl); } .overall small { font-size:var(--fs-sm); } .rating { margin-block:var(--space-3); }
    .score-row { margin-block:var(--space-2); } .score-row span { flex:0 0 7rem; } progress { flex:1; height:.7rem; accent-color:var(--c-accent); }
  `,
})
export class SupplierScorePage {
  private readonly companyRepository = inject(CompaniesRepository);
  private readonly reviewsRepository = inject(ReviewsRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  readonly companies = signal<Company[]>([]);
  readonly reviews = signal<Review[]>([]);
  readonly rentals = signal<Rental[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');

  constructor() {
    void this.loadScores();
  }

  async loadScores(): Promise<void> {
    this.loading.set(true); this.error.set('');
    try {
      const companies = await firstValueFrom(this.companyRepository.list({ status: 'approved' }));
      const [reviews, rentals, bookings] = await Promise.all([
        firstValueFrom(this.reviewsRepository.list({ targetType: 'company', status: 'visible' })),
        firstValueFrom(this.rentalsRepository.list()),
        firstValueFrom(this.bookingsRepository.list()),
      ]);
      this.companies.set(companies); this.reviews.set(reviews); this.rentals.set(rentals); this.bookings.set(bookings);
    } catch { this.error.set('Could not load supplier performance. Please try again.'); }
    finally { this.loading.set(false); }
  }

  score(company: Company): number {
    const stored = company.score?.overall;
    if (stored !== undefined) return stored;
    return Math.round((company.rating.average / 5) * 100);
  }
  qualityScore(company: Company): number { return company.score?.quality ?? Math.round((company.rating.average / 5) * 100); }
  punctuality(companyId: string): number {
    const records = this.rentals().filter((rental) => rental.companyId === companyId && ['completed', 'late', 'returned'].includes(rental.status));
    if (!records.length) return 0;
    return Math.round(records.filter((rental) => rental.status !== 'late').length / records.length * 100);
  }
  completion(companyId: string): number {
    const rentalRecords = this.rentals().filter((rental) => rental.companyId === companyId);
    const bookingRecords = this.bookings().filter((booking) => booking.companyId === companyId);
    const total = rentalRecords.length + bookingRecords.length;
    if (!total) return 0;
    const complete = rentalRecords.filter((rental) => ['returned', 'completed'].includes(rental.status)).length + bookingRecords.filter((booking) => booking.status === 'completed').length;
    return Math.round(complete / total * 100);
  }
}
