import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { CompaniesRepository } from '@data/repositories/companies.repository';

const COMPANIES_PER_PAGE = 12;

@Component({
  selector: 'app-companies-listing',
  imports: [RouterLink, DataStateComponent],
  templateUrl: './companies-listing.page.html',
  styleUrl: './companies-listing.page.scss',
})
export class CompaniesListingPage {
  private readonly companiesRepository = inject(CompaniesRepository);
  readonly companies = signal<Awaited<ReturnType<typeof this.loadcompanies>>>([]);
  readonly companiesState = signal({ loading: true, error: '' });
  private async loadcompanies() {
    const rows = await firstValueFrom(this.companiesRepository.list());
    return rows.filter((row) => row.status === 'approved');
  }
  async refreshcompanies() {
    this.companiesState.set({ loading: true, error: '' });
    try {
      this.companies.set(await this.loadcompanies());
      this.companiesState.set({ loading: false, error: '' });
    } catch {
      this.companiesState.set({
        loading: false,
        error: 'Unable to load companies. Please try again.',
      });
    }
  }
  readonly query = signal('');
  readonly city = signal('');
  readonly kind = signal('');
  readonly minRating = signal(0);
  readonly sort = signal<'rating' | 'name'>('rating');
  readonly page = signal(1);
  readonly cities = computed(() =>
    [...new Set(this.companies().map((company) => company.location.city))].sort(),
  );
  readonly filtered = computed(() => {
    const rows = this.companies().filter(
      (company) =>
        (!this.city() || company.location.city === this.city()) &&
        (!this.kind() || company.kinds.some((kind) => kind === this.kind())) &&
        company.rating.average >= this.minRating() &&
        (company.name + ' ' + company.description + ' ' + company.businessType)
          .toLowerCase()
          .includes(this.query().trim().toLowerCase()),
    );
    return rows.sort((first, second) =>
      this.sort() === 'name'
        ? first.name.localeCompare(second.name)
        : second.rating.average - first.rating.average,
    );
  });
  readonly visible = computed(() =>
    this.filtered().slice(
      (this.page() - 1) * COMPANIES_PER_PAGE,
      this.page() * COMPANIES_PER_PAGE,
    ),
  );
  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / COMPANIES_PER_PAGE)),
  );
  constructor() {
    void this.refreshcompanies();
  }
  readonly kindOptions = [
    { value: '', label: 'All' },
    { value: 'equipment', label: 'Equipment' },
    { value: 'service', label: 'Services' },
    { value: 'venue', label: 'Venues' },
    { value: 'catering', label: 'Catering' },
  ];
  readonly hasActiveFilters = computed(
    () => !!(this.query() || this.city() || this.kind() || this.minRating()),
  );
  onSearch(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }
  onCity(event: Event) {
    this.city.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }
  onRating(event: Event) {
    this.minRating.set(Number((event.target as HTMLSelectElement).value));
    this.page.set(1);
  }
  onSort(event: Event) {
    this.sort.set((event.target as HTMLSelectElement).value === 'name' ? 'name' : 'rating');
    this.page.set(1);
  }
  onKind(value: string) {
    this.kind.set(value);
    this.page.set(1);
  }
  /** Two letters of the company name, shown when the company has no logo. */
  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('');
  }
  clearFilters() {
    this.query.set('');
    this.city.set('');
    this.kind.set('');
    this.minRating.set(0);
    this.sort.set('rating');
    this.page.set(1);
  }
}
