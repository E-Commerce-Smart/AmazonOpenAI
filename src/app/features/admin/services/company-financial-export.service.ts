import { AdminCatalogExportService, type CatalogReport } from './admin-catalog-export.service';
import { Injectable, Injector, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { companyFinancialReport, type FinancialReportScope } from './company-financial-report';
import { downloadReportWorkbook } from './report-xlsx';

@Injectable({ providedIn: 'root' })
export class CompanyFinancialExportService {
  private readonly injector = inject(Injector);
  async export(scope: Omit<FinancialReportScope, 'generatedAt'>): Promise<void> {
    if (scope.from && scope.to && scope.from > scope.to) throw new Error('Invalid date range');
    // Fresh complete lists also resolve multi-company payment targets outside the selected scope.
    // Fail the whole export if a source is unavailable; never download a misleading partial financial report.
    const [companies, users, orders, rentals, bookings, payments] = await Promise.all([
      firstValueFrom(this.injector.get(CompaniesRepository).list().pipe(timeout(20000))),
      firstValueFrom(this.injector.get(UsersRepository).list().pipe(timeout(20000))),
      firstValueFrom(this.injector.get(OrdersRepository).list().pipe(timeout(20000))),
      firstValueFrom(this.injector.get(RentalsRepository).list().pipe(timeout(20000))),
      firstValueFrom(this.injector.get(BookingsRepository).list().pipe(timeout(20000))),
      firstValueFrom(this.injector.get(PaymentsRepository).list().pipe(timeout(20000))),
    ]);
    const generatedAt = new Date().toISOString();
    const sheets = companyFinancialReport({ companies, users, orders, rentals, bookings, payments }, { ...scope, generatedAt });
    const catalog = this.injector.get(AdminCatalogExportService);
    const sections: { key: CatalogReport; name: string }[] = [
      { key: 'products', name: 'Products' }, { key: 'services', name: 'Services' }, { key: 'venues', name: 'Venues' }, { key: 'catering', name: 'Catering' },
      { key: 'categories', name: 'Categories' }, { key: 'users', name: 'Users' }, { key: 'feedback', name: 'Reviews and comments' },
    ];
    const catalogSheets = await Promise.all(sections.map(async section => ({ name: section.name, headerRow: 1, rows: await catalog.rows(section.key, scope.companyIds) })));
    const includedCompanies = companies.filter(company => scope.companyIds === undefined || scope.companyIds.includes(company.id));
    sheets.push({ name: 'Companies', headerRow: 1, rows: [['Company ID', 'Company', 'Status', 'City', 'Business type', 'Created'], ...includedCompanies.map(company => [company.id, company.name, company.status, company.location?.city, company.businessType, company.createdAt])] }, ...catalogSheets);
    sheets.push({ name: 'Export scope', headerRow: 1, rows: [['Section', 'Scope'], ['Financial sheets', 'Selected companies and transaction creation-date range; linked payments retain the financial report rules.'], ['Products, services, venues, catering', 'All current listings of the selected companies, regardless of creation date.'], ['Users, categories, reviews and comments', 'Platform-wide reference data; no credentials or biometric fields are exported.']] });
    const name = scope.companyIds?.length === 1 ? 'company-' + encodeURIComponent(scope.companyIds[0]) : 'companies';
    downloadReportWorkbook(name + '-complete-report-' + generatedAt.slice(0, 10) + '.xlsx', sheets);
  }
}
