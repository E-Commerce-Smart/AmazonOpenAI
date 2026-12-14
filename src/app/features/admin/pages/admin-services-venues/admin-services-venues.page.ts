import { newestFirst } from '@shared/utils/newest-first';
import { ADMIN_SERVICE_GROUPS } from '../../services/admin-service-groups';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import type { Company } from '@data/models/company.model';
// URL: /admin/services-venues
// Moderate services and venues.
// Data used: services, venues, catering
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Service } from '@data/models/service.model';
import type { Venue } from '@data/models/venue.model';
import type { CateringOffer } from '@data/models/catering-offer.model';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';
type Listing = Service | Venue | CateringOffer;

@Component({
  selector: 'app-admin-services-venues-page',
  imports: [ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  styleUrls: ['../../raghad-palette.scss', '../../admin-polish.scss', './listings-table.scss'],
  template: `
    <section class="admin-page">
      <header class="admin-hero">
        <p class="eyebrow">ADMINISTRATION <span aria-hidden="true">✦</span> Exceptional experiences</p>
        <app-page-header title="Services, venues and catering" subtitle="Curate the services, spaces, and catering behind memorable occasions." />
      </header>
      <div class="filters" role="group" aria-label="Filter results">
        <label>Type <select #kindInput (change)="changeKind(kindInput.value)" [disabled]="isSaving()"><option value="service">All services</option>@for (group of serviceGroups; track group.value) { <option [value]="group.value">{{ group.label }}</option> }</select></label>
        <label>Company <select #companyInput [value]="company()" (change)="company.set(companyInput.value); page.set(1)"><option value="">All companies</option>@for (item of companies(); track item.id) { <option [value]="item.id">{{ item.name }}</option> }</select></label>
        <label>Search <input #searchInput (input)="search.set(searchInput.value); page.set(1)" /></label>
        @if (kind() === 'service') { <label>Service category <select #serviceKind [value]="serviceType()" (change)="serviceType.set(serviceKind.value); page.set(1)"><option value="">All services</option>@for (value of serviceTypes; track value) { <option [value]="value">{{ value }}</option> }</select></label> }
        <label>Status <select #statusInput (change)="status.set(statusInput.value); page.set(1)"><option value="">All</option><option value="published">Published</option><option value="hidden">Hidden</option><option value="pending-review">Pending review</option><option value="draft">Draft</option><option value="rejected">Rejected</option></select></label>
      </div>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No listings found" (retry)="load()">
        <div class="listings-table-wrap" role="region" aria-label="Services, venues and catering listings" tabindex="0">
          <table class="listings-table">
            <caption class="sr-only">Listings with company, publication status, and moderation actions</caption>
            <colgroup><col class="col-listing" /><col class="col-company" /><col class="col-status" /><col class="col-actions" /></colgroup>
            <thead><tr><th scope="col">Listing</th><th scope="col">Company</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              @for (item of visible(); track item.id) {
                <tr>
                  <th scope="row"><div class="listing-cell">
                    @if (item.images?.[0]; as photo) { <img [src]="photo" [alt]="item.name" width="48" height="48" loading="lazy" /> }
                    @else { <span class="listing-placeholder" aria-label="No listing image">—</span> }
                    <div><strong>{{ item.name }}</strong><small class="listing-description" [title]="item.description">{{ item.description }}</small></div>
                  </div></th>
                  <td data-label="Company">{{ item.company.name }}<small>{{ item.companyId }}</small></td>
                  <td data-label="Status"><app-status-badge [status]="item.status" /></td>
                  <td data-label="Actions"><div class="listing-actions">
                    <button class="primary" type="button" (click)="setStatus(item)" [disabled]="isSaving()" [attr.aria-label]="(item.status === 'published' ? 'Hide ' : 'Publish ') + item.name">{{ item.status === 'published' ? 'Hide' : 'Publish' }}</button>
                    <button class="danger-outline" type="button" (click)="pendingDelete.set(item)" [disabled]="isSaving()" [attr.aria-label]="'Delete ' + item.name">Delete</button>
                  </div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [total]="filtered().length" [pageSize]="10" [(page)]="page" />
      </app-data-state>
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Delete listing?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />

    </section>
  `,
})
export class AdminServicesVenuesPage {
  private readonly companiesRepository = inject(CompaniesRepository);
  readonly companies = signal<Company[]>([]);
  readonly search = signal('');
  readonly serviceType = signal('');
  readonly serviceGroups = ADMIN_SERVICE_GROUPS;
  readonly serviceTypes = ['planning', 'decoration', 'photography', 'technical', 'transport', 'other'];
  private readonly services = inject(ServicesRepository);
  private readonly venues = inject(VenuesRepository);
  private readonly catering = inject(CateringRepository);
  readonly kind = signal('service');
  readonly items = signal<Listing[]>([]);
  readonly company = signal('');
  readonly status = signal('');
  readonly page = signal(1);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly pendingDelete = signal<Listing | null>(null);
  readonly filtered = computed(() => newestFirst(this.items()).filter(item => (!this.company() || item.companyId === this.company()) && (!this.status() || item.status === this.status()) && item.name.toLowerCase().includes(this.search().trim().toLowerCase()) && (this.kind() !== 'service' || !this.serviceType() || ('kind' in item && item.kind === this.serviceType())) ));
  readonly visible = computed(() => pageSlice(this.filtered(), this.page(), 10));
  constructor() { void this.load(); }
  changeKind(value: string): void {
    if (this.isSaving() || !['service', ...this.serviceGroups.map(group => group.value)].includes(value)) return;
    const kind = value === 'venue' || value === 'catering' ? value : 'service';
    this.kind.set(kind); this.serviceType.set(value === 'service' || kind !== 'service' ? '' : value);
    this.page.set(1); this.pendingDelete.set(null); void this.load();
  }
  async load(): Promise<void> {
    const kind = this.kind();
    this.isLoading.set(true); this.error.set('');
    try {
      const companies = await firstValueFrom(this.companiesRepository.list());
      this.companies.set(companies);
      let items: Listing[];
      if (kind === 'service') items = await firstValueFrom(this.services.list());
      else if (kind === 'venue') items = await firstValueFrom(this.venues.list());
      else items = await firstValueFrom(this.catering.list());
      if (kind === this.kind()) this.items.set(items);
    } catch { if (kind === this.kind()) this.error.set('Could not load listings. Please retry.'); }
    finally { if (kind === this.kind()) this.isLoading.set(false); }
  }
  async setStatus(item: Listing): Promise<void> {
    if (this.isSaving()) return;
    this.isSaving.set(true); this.actionError.set('');
    const status = item.status === 'published' ? 'hidden' : 'published';
    try {
      if (this.kind() === 'service') await firstValueFrom(this.services.update(item.id, { status }));
      else if (this.kind() === 'venue') await firstValueFrom(this.venues.update(item.id, { status }));
      else await firstValueFrom(this.catering.update(item.id, { status }));
      await this.load();
    } catch { this.actionError.set('Could not update listing. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async remove(): Promise<void> {
    const item = this.pendingDelete();
    if (!item || this.isSaving()) return;
    this.pendingDelete.set(null); this.isSaving.set(true); this.actionError.set('');
    try {
      if (this.kind() === 'service') await firstValueFrom(this.services.delete(item.id));
      else if (this.kind() === 'venue') await firstValueFrom(this.venues.delete(item.id));
      else await firstValueFrom(this.catering.delete(item.id));
      this.page.set(1);
      await this.load();
    } catch { this.actionError.set('Could not delete listing. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
}
