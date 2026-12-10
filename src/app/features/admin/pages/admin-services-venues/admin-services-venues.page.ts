// Page #55   |   Owner: Raghad   |   URL: /admin/services-venues
// Moderate services and venues.
// Data used: services, venues, catering
// YOUR PROMPT: run  npm run task -- 55  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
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
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="Services, venues and catering" />
      <label>Type <select #kindInput (change)="changeKind(kindInput.value)" [disabled]="isSaving()"><option value="service">Services</option><option value="venue">Venues</option><option value="catering">Catering</option></select></label>
      <label>Company id <input #companyInput (input)="company.set(companyInput.value); page.set(1)" /></label>
      <label>Status <select #statusInput (change)="status.set(statusInput.value); page.set(1)"><option value="">All</option><option value="published">Published</option><option value="hidden">Hidden</option><option value="pending-review">Pending review</option><option value="draft">Draft</option><option value="rejected">Rejected</option></select></label>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No listings found" (retry)="load()">
        @for (item of visible(); track item.id) {
          <article><h2>{{ item.name }}</h2><p>{{ item.company.name }} · {{ item.description }}</p><app-status-badge [status]="item.status" />
            <button type="button" (click)="setStatus(item)" [disabled]="isSaving()">{{ item.status === 'published' ? 'Hide' : 'Publish' }}</button>
            <button type="button" (click)="pendingDelete.set(item)" [disabled]="isSaving()">Delete</button>
          </article>
        }
        <app-pagination [total]="filtered().length" [pageSize]="10" [(page)]="page" />
      </app-data-state>
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Delete listing?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />

    </section>
  `,
})
export class AdminServicesVenuesPage {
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
  readonly filtered = computed(() => this.items().filter(item => (!this.company() || item.companyId === this.company()) && (!this.status() || item.status === this.status())));
  readonly visible = computed(() => pageSlice(this.filtered(), this.page(), 10));
  constructor() { void this.load(); }
  changeKind(kind: string): void { if (!this.isSaving() && ['service', 'venue', 'catering'].includes(kind)) { this.kind.set(kind); this.page.set(1); this.pendingDelete.set(null); void this.load(); } }
  async load(): Promise<void> {
    const kind = this.kind();
    this.isLoading.set(true); this.error.set('');
    try {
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
