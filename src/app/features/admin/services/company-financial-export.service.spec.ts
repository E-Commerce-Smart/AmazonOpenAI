import { AdminCatalogExportService } from './admin-catalog-export.service';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { CompanyFinancialExportService } from './company-financial-export.service';
describe('CompanyFinancialExportService', () => {
  const users = { list: vi.fn() }; const payments = { list: vi.fn() };
  const filenames: string[] = [];
  const blobs: Blob[] = [];
  const catalog = { rows: vi.fn() };
  afterEach(() => vi.restoreAllMocks());
  beforeEach(() => {
    vi.clearAllMocks(); filenames.length = 0; blobs.length = 0; catalog.rows.mockResolvedValue([['Name'], ['Example']]);
    vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => { blobs.push(blob as Blob); return 'blob:financial-report'; });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { filenames.push(this.download); });
    users.list.mockReturnValue(of([])); payments.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [{ provide: AdminCatalogExportService, useValue: catalog },
      { provide: CompaniesRepository, useValue: { list: () => of([]) } }, { provide: UsersRepository, useValue: users },
      { provide: OrdersRepository, useValue: { list: () => of([]) } }, { provide: RentalsRepository, useValue: { list: () => of([]) } },
      { provide: BookingsRepository, useValue: { list: () => of([]) } }, { provide: PaymentsRepository, useValue: payments },
    ] });
  });
  it('downloads financial and catalog worksheets together in one xlsx file', async () => {
    await TestBed.inject(CompanyFinancialExportService).export({ companyIds: ['company'], title: 'Company' });
    expect(URL.createObjectURL).toHaveBeenCalledOnce();
    expect(catalog.rows).toHaveBeenCalledTimes(7);
    expect(catalog.rows).toHaveBeenCalledWith('products', ['company']);
    const content = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsText(blobs[0]); });
    for (const name of ['Products', 'Services', 'Venues', 'Catering', 'Categories', 'Users', 'Reviews and comments', 'Companies', 'Export scope']) expect(content).toContain('name="' + name + '"');
    expect(filenames[0]).toMatch(/^company-company-complete-report-\d{4}-\d{2}-\d{2}\.xlsx$/);
  });
  it('does not download an incomplete financial report on payment or user source failure', async () => {
    payments.list.mockReturnValue(throwError(() => new Error('offline')));
    await expect(TestBed.inject(CompanyFinancialExportService).export({ title: 'All' })).rejects.toThrow('offline');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    payments.list.mockReturnValue(of([])); users.list.mockReturnValue(throwError(() => new Error('users unavailable')));
    await expect(TestBed.inject(CompanyFinancialExportService).export({ title: 'All' })).rejects.toThrow('users unavailable');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
  it('does not download a partial workbook if a catalog source fails', async () => {
    catalog.rows.mockRejectedValue(new Error('products unavailable'));
    await expect(TestBed.inject(CompanyFinancialExportService).export({ title: 'All' })).rejects.toThrow('products unavailable');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

});
