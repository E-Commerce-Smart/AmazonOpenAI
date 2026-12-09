import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { CompaniesRepository } from '@data/repositories/companies.repository';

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
  readonly page = signal(1);
  readonly cities = computed(() =>
    [...new Set(this.companies().map((company) => company.location.city))].sort(),
  );
  readonly filtered = computed(() =>
    this.companies().filter(
      (company) =>
        (!this.city() || company.location.city === this.city()) &&
        (!this.kind() || company.kinds.some((kind) => kind === this.kind())) &&
        company.rating.average >= this.minRating() &&
        (company.name + ' ' + company.description + ' ' + company.businessType)
          .toLowerCase()
          .includes(this.query().trim().toLowerCase()),
    ),
  );
  readonly visible = computed(() =>
    this.filtered().slice((this.page() - 1) * 12, this.page() * 12),
  );
  constructor() {
    void this.refreshcompanies();
  }
}
