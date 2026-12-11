import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataStateComponent } from '@shared/ui';
import { Company } from '@data/models/company.model';

const kindLabels: Record<Company['kinds'][number], string> = {
  equipment: 'Equipment',
  service: 'Services',
  venue: 'Venues',
  catering: 'Catering',
};

@Component({
  selector: 'app-featured-companies',
  imports: [RouterLink, DataStateComponent],
  styleUrl: './featured-companies.component.scss',
  template: `
    <section aria-labelledby="suppliers-title">
      <header class="section-head">
        <div class="heading-copy">
          <p class="eyebrow">Trusted event partners</p>
          <h2 id="suppliers-title">Featured companies</h2>
          <p class="intro">Meet local teams ready to help bring your event together.</p>
        </div>
        <a class="browse-link" routerLink="/companies">Browse all companies <span aria-hidden="true">↗</span></a>
      </header>
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!companies().length" emptyTitle="No companies to feature yet" (retry)="retry.emit()">
        <div class="company-grid">
          @for (company of companies(); track company.id) {
            @let kinds = company.kinds;
            <article class="company-card">
              <div class="cover" [attr.data-kind]="kinds[0]" aria-hidden="true">
                @if (profilePhoto(company.coverUrl); as photo) {
                  <img #coverImage [src]="photo" alt="" loading="lazy" decoding="async"
                    (error)="coverImage.hidden = true" />
                }
                <svg class="cover-ribbon" viewBox="0 0 500 85" preserveAspectRatio="none" focusable="false">
                  <path class="cover-fold" d="M0 65C115-22 167 10 262 43S440 75 500 4V85H0Z"/>
                  <path class="cover-fold-light" d="M0 78C102 10 214 56 321 59S464 25 500 0V85H0Z"/>
                  <path class="cover-thread" d="M0 84C86 9 149 13 228 40S419 95 500 4"/>
                  <path class="cover-edge" d="M0 83C72 58 161 78 275 78S418 73 500 84V85H0Z"/>
                </svg>
              </div>
              <div class="card-content">
                <div class="company-heading">
                  <span class="company-logo" aria-hidden="true">
                    <span>{{ company.name.trim().slice(0, 2).toUpperCase() }}</span>
                    @if (profilePhoto(company.logoUrl); as logo) {
                      <img #logoImage [src]="logo" alt="" loading="lazy" decoding="async"
                        (error)="logoImage.hidden = true" />
                    }
                  </span>
                  <h3>{{ company.name }}</h3>
                  <div class="rating">
                    @if (company.rating.count > 0) {
                      <span aria-hidden="true">★</span>
                      <strong [attr.aria-label]="company.rating.average + ' out of 5'">{{ company.rating.average }}</strong>
                      <span class="review-count" [attr.aria-label]="company.rating.count + ' reviews'">({{ company.rating.count }})</span>
                    } @else {
                      <span>No reviews yet</span>
                    }
                  </div>
                  <p class="metadata">
                    @if (company.location.city; as city) {
                      <span>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 0 1 14 0Z"/>
                          <circle cx="12" cy="9" r="2.4"/>
                        </svg>
                        {{ city }}
                      </span>
                    }
                    <span>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>
                      </svg>
                      {{ businessLabel(company) }}
                    </span>
                  </p>
                </div>
                @if (company.description; as description) {
                  <p class="description">{{ description }}</p>
                }
                @if (kinds.length) {
                  <ul class="specialties" aria-label="Supplier specialties" role="list">
                    @for (kind of kinds; track kind) {
                      <li>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          @switch (kind) {
                            @case ('equipment') { <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/> }
                            @case ('venue') { <path d="M3 21V9l9-6 9 6v12M1 21h22M9 21v-7h6v7"/> }
                            @case ('service') { <path d="M12 2v5m0 10v5M2 12h5m10 0h5M5 5l4 4m6 6 4 4m0-14-4 4m-6 6-4 4"/> }
                            @case ('catering') { <path d="M3 19h18M2 16h20M4 16v-2a8 8 0 0 1 16 0v2m-8-10V4"/> }
                          }
                        </svg>
                        {{ kindLabels[kind] }}
                      </li>
                    }
                  </ul>
                }
                <a class="profile-link" [routerLink]="['/companies', company.id]"
                  [attr.aria-label]="'View company profile: ' + company.name">
                  View company profile <span class="arrow" aria-hidden="true">→</span>
                </a>
              </div>
            </article>
          }
        </div>
      </app-data-state>
    </section>
  `,
})
export class FeaturedCompaniesComponent {
  readonly companies = input<Company[]>([]);
  readonly loading = input(false);
  readonly error = input('');
  readonly retry = output<void>();
  readonly kindLabels = kindLabels;

  profilePhoto(url: string | undefined): string | undefined {
    const photo = url?.trim();
    return photo && !/^https?:\/\/picsum\.photos\//i.test(photo) ? photo : undefined;
  }

  businessLabel(company: Company): string {
    return company.businessType?.trim() || 'Event supplier';
  }
}
