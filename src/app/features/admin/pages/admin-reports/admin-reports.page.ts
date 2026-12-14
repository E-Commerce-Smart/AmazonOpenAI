import { newestFirst } from '@shared/utils/newest-first';
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Company } from '@data/models/company.model';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import type { Booking } from '@data/models/booking.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { DataStateComponent, PageHeaderComponent } from '@shared/ui';
import { downloadCsv } from '@shared/utils/export-csv';
import { CompanyFinancialExportService } from '../../services/company-financial-export.service';
export { csvCell } from '@shared/utils/export-csv';

@Component({
  selector: 'app-admin-reports-page',
  imports: [DataStateComponent, PageHeaderComponent],
  styleUrls: ['../../raghad-palette.scss', '../../admin-polish.scss', './reports-layout.scss'],
  template: `
    <section class="admin-page">
      <header class="admin-hero"><p class="eyebrow">ADMINISTRATION <span aria-hidden="true">✦</span> Company reports</p><app-page-header title="Reports" subtitle="Download one complete Excel workbook with financial activity and marketplace data." /></header>
      <div class="report-filter"><label>Company name<select #companyInput [value]="selectedCompanyId()" (change)="selectedCompanyId.set(companyInput.value)"><option value="">All companies</option>@for (company of companyOptions(); track company.id) { <option [value]="company.id">{{ company.name }}</option> }</select></label><label>Created from<input type="date" #fromInput [value]="from()" (change)="from.set(fromInput.value)" /></label><label>Created to<input type="date" #toInput [value]="to()" (change)="to.set(toInput.value)" /></label><button type="button" (click)="selectedCompanyId.set(''); from.set(''); to.set('')">Clear</button></div>
      @if (from() && to() && from() > to()) { <p role="alert">End date must not precede start date.</p> }
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="false" (retry)="load()">
        <section class="panel companies-panel">
          <div class="company-heading"><div><h2>Companies <span class="result-count">{{ companySummaries().length }}</span></h2><p>All companies are shown, including companies without transactions.</p></div><button class="primary" type="button" (click)="exportFinancial()" [disabled]="exporting() || isLoading() || invalidRange()">{{ exporting() ? 'Preparing…' : 'Export complete Excel' }}</button></div>
          <div class="table-scroll" role="region" aria-label="Company reports" tabindex="0"><table><thead><tr><th>Company</th><th>Status</th><th>Orders</th><th>Rentals</th><th>Bookings</th><th>Confirmed value</th><th>Report</th></tr></thead><tbody>
            @for (row of companySummaries(); track row.id) { <tr><th scope="row">{{ row.name }}</th><td>{{ row.status }}</td><td>{{ row.orders }}</td><td>{{ row.rentals }}</td><td>{{ row.bookings }}</td><td>@for (total of row.totals; track total.currency) { <span class="currency-total">{{ total.amount }} {{ total.currency }}</span> } @empty { <span class="no-activity">No transactions</span> }</td><td><button type="button" (click)="exportCompany(row.id)" [disabled]="exporting() || invalidRange()">Report Excel</button></td></tr> }
            @empty { <tr><td colspan="7">No companies found.</td></tr> }
          </tbody></table></div>
          <p class="section-note">Values include confirmed orders, approved rentals and accepted bookings. They are transaction values, not paid revenue. Currencies are kept separate.</p>
        </section>
        @if (exporting()) { <p role="status">Preparing the complete Excel report…</p> }
        @if (exportError()) { <p role="alert">{{ exportError() }}</p> }
      </app-data-state>
    </section>
  `,
})
export class AdminReportsPage {
  private readonly companiesRepository = inject(CompaniesRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly financialExport = inject(CompanyFinancialExportService);
  readonly companies = signal<Company[]>([]);
  readonly orders = signal<Order[]>([]);
  readonly rentals = signal<Rental[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly selectedCompanyId = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly invalidRange = computed(() => !!this.from() && !!this.to() && this.from() > this.to());
  private inPeriod(createdAt: string): boolean { return !this.invalidRange() && (!this.from() || (createdAt ?? '').slice(0, 10) >= this.from()) && (!this.to() || (createdAt ?? '').slice(0, 10) <= this.to()); }
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly exporting = signal(false);
  readonly exportError = signal('');
  readonly companyOptions = computed(() => [...this.companies()].sort((a, b) => a.name.localeCompare(b.name)));
  readonly matchingCompanies = computed(() => this.companyOptions().filter(company => !this.selectedCompanyId() || company.id === this.selectedCompanyId()));
  readonly companySummaries = computed(() => newestFirst(this.matchingCompanies()).map(company => {
    const orders = this.orders().filter(item => item.companyId === company.id && this.inPeriod(item.createdAt));
    const rentals = this.rentals().filter(item => item.companyId === company.id && this.inPeriod(item.createdAt));
    const bookings = this.bookings().filter(item => item.companyId === company.id && this.inPeriod(item.createdAt));
    const values = [
      ...orders.filter(item => !['pending', 'cancelled', 'refunded'].includes(item.status)).map(item => ({ amount: item.totals.total, currency: item.totals.currency })),
      ...rentals.filter(item => !['requested', 'rejected', 'cancelled'].includes(item.status)).map(item => ({ amount: item.totalDue, currency: item.currency })),
      ...bookings.filter(item => ['accepted', 'completed'].includes(item.status)).map(item => ({ amount: item.price.total, currency: item.price.currency })),
    ];
    const totals = Array.from(new Set(values.map(item => item.currency))).map(currency => ({ currency, amount: values.filter(item => item.currency === currency).reduce((sum, item) => sum + item.amount, 0) }));
    return { id: company.id, name: company.name, status: company.status, orders: orders.length, rentals: rentals.length, bookings: bookings.length, totals };
  }));
  constructor() { void this.load(); }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try {
      const [companies, orders, rentals, bookings] = await Promise.all([firstValueFrom(this.companiesRepository.list()), firstValueFrom(this.ordersRepository.list()), firstValueFrom(this.rentalsRepository.list()), firstValueFrom(this.bookingsRepository.list())]);
      this.companies.set(companies); this.orders.set(orders); this.rentals.set(rentals); this.bookings.set(bookings);
    } catch { this.error.set('Could not load company reports. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
  activityRows(companyId?: string, kind = '') {
    const matches = (id: string) => companyId ? id === companyId : !this.selectedCompanyId().trim() || this.matchingCompanies().some(company => company.id === id);
    return [
      ...(!kind || kind === 'order' ? this.orders().filter(item => matches(item.companyId) && this.inPeriod(item.createdAt)).map(item => ['Order', item.orderNo, item.companyId, item.userId, item.createdAt, item.status, item.totals.total, item.totals.currency]) : []),
      ...(!kind || kind === 'rental' ? this.rentals().filter(item => matches(item.companyId) && this.inPeriod(item.createdAt)).map(item => ['Rental', item.rentalNo, item.companyId, item.userId, item.createdAt, item.status, item.totalDue, item.currency]) : []),
      ...(!kind || kind === 'booking' ? this.bookings().filter(item => matches(item.companyId) && this.inPeriod(item.createdAt)).map(item => ['Booking', item.bookingNo, item.companyId, item.userId, item.createdAt, item.status, item.price.total, item.price.currency]) : []),
    ];
  }
  exportCsv(): void {
    downloadCsv('company-summary.csv', [['Company', 'Status', 'Orders', 'Rentals', 'Bookings', 'Currency', 'Confirmed value'], ...this.companySummaries().flatMap(row => (row.totals.length ? row.totals : [{ currency: '', amount: 0 }]).map(total => [row.name, row.status, row.orders, row.rentals, row.bookings, total.currency, total.amount]))]);
  }
  async exportCompany(companyId: string): Promise<void> {
    const company = this.companies().find(item => item.id === companyId);
    if (company) await this.exportFinancial([companyId], company.name);
  }
  async exportFinancial(companyIds?: string[], title?: string): Promise<void> {
    if (this.exporting() || this.invalidRange()) return;
    this.exporting.set(true); this.exportError.set('');
    try {
      await this.financialExport.export({ companyIds: companyIds ?? (this.selectedCompanyId().trim() ? this.matchingCompanies().map(c => c.id) : undefined), from: this.from(), to: this.to(), title: title || (this.selectedCompanyId().trim() ? this.companyOptions().find(company => company.id === this.selectedCompanyId())?.name || 'Selected company' : 'All companies') });
    } catch { this.exportError.set('Could not export the complete report. All data sources must be available. Please retry.'); }
    finally { this.exporting.set(false); }
  }
}
