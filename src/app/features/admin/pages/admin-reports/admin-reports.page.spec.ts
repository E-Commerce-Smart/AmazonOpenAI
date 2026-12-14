import { CompanyFinancialExportService } from '../../services/company-financial-export.service';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { AdminCatalogExportService } from '../../services/admin-catalog-export.service';
import { AdminReportsPage, csvCell } from './admin-reports.page';


const files: Blob[] = [];
function captureDownloads(): void {
  vi.restoreAllMocks(); files.length = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => { files.push(blob as Blob); return 'blob:report'; });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
}
function reportText(index: number): Promise<string> {
  return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsText(files[index]); });
}
describe('AdminReportsPage company reports', () => {
  const companies = { list: vi.fn() };
  const orders = { list: vi.fn() };
  const rentals = { list: vi.fn() };
  const bookings = { list: vi.fn() };
  const catalog = { export: vi.fn() };
  const financial = { export: vi.fn() };
  beforeEach(() => {
    vi.clearAllMocks(); captureDownloads();
    companies.list.mockReturnValue(of([{ id: 'one', name: 'Event Company', status: 'approved' }, { id: 'two', name: 'New Company', status: 'pending' }]));
    orders.list.mockReturnValue(of([])); rentals.list.mockReturnValue(of([])); bookings.list.mockReturnValue(of([]));
    catalog.export.mockResolvedValue(undefined); financial.export.mockResolvedValue(undefined);
    TestBed.configureTestingModule({ providers: [{ provide: CompaniesRepository, useValue: companies }, { provide: OrdersRepository, useValue: orders }, { provide: RentalsRepository, useValue: rentals }, { provide: BookingsRepository, useValue: bookings }, { provide: AdminCatalogExportService, useValue: catalog }, { provide: CompanyFinancialExportService, useValue: financial }] });
  });
  it('shows every company including zero-activity companies, with company and creation-date filters', async () => {
    const fixture = TestBed.createComponent(AdminReportsPage); await fixture.whenStable();
    expect(fixture.componentInstance.companySummaries()).toHaveLength(2);
    expect(fixture.componentInstance.companySummaries()[1]).toMatchObject({ orders: 0, rentals: 0, bookings: 0, totals: [] });
    expect(fixture.nativeElement.querySelectorAll('input[type=date]')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('.stat-grid')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('input')).toHaveLength(2);
    fixture.componentInstance.selectedCompanyId.set('two'); fixture.detectChanges();
    expect(fixture.componentInstance.companySummaries().map(row => row.id)).toEqual(['two']);
  });
  it('keeps currencies separate and counts only confirmed transaction values', async () => {
    orders.list.mockReturnValue(of([
      { companyId: 'one', status: 'confirmed', totals: { total: 30, currency: 'JOD' } },
      { companyId: 'one', status: 'cancelled', totals: { total: 900, currency: 'JOD' } },
    ]));
    rentals.list.mockReturnValue(of([{ companyId: 'one', status: 'approved', totalDue: 10, currency: 'USD' }]));
    bookings.list.mockReturnValue(of([{ companyId: 'one', status: 'accepted', price: { total: 20, currency: 'JOD' } }]));
    const fixture = TestBed.createComponent(AdminReportsPage); await fixture.whenStable();
    expect(fixture.componentInstance.companySummaries()[0]).toMatchObject({ orders: 2, rentals: 1, bookings: 1, totals: [{ currency: 'JOD', amount: 50 }, { currency: 'USD', amount: 10 }] });
  });
  it('exports one company without leaking transactions from other companies', async () => {
    orders.list.mockReturnValue(of([
      { companyId: 'one', orderNo: 'A', createdAt: '2027-01-01', status: 'pending', totals: { total: 30, currency: 'JOD' } },
      { companyId: 'two', orderNo: 'B', createdAt: '2026-01-01', status: 'pending', totals: { total: 20, currency: 'JOD' } },
    ]));
    const fixture = TestBed.createComponent(AdminReportsPage); await fixture.whenStable(); const page = fixture.componentInstance;
    await page.exportCompany('one');
    expect(financial.export).toHaveBeenCalledWith({ companyIds: ['one'], from: '', to: '', title: 'Event Company' });
    page.selectedCompanyId.set('two'); expect(page.activityRows(undefined, 'order').map(row => row[1])).toEqual(['B']);
    page.exportCsv(); expect(await reportText(0)).toContain('New Company');
  });
  it('reports loading errors and allows retry', async () => {
    companies.list.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(AdminReportsPage); await fixture.whenStable();
    expect(fixture.componentInstance.error()).toContain('Could not load');
    companies.list.mockReturnValue(of([])); await fixture.componentInstance.load(); expect(fixture.componentInstance.error()).toBe('');
  });
  it('offers one complete-workbook action instead of the old export card', async () => {
    const fixture = TestBed.createComponent(AdminReportsPage); await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.export-panel')).toBeNull();
    const button = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(item => item.textContent?.includes('Export complete Excel'));
    expect(button).toBeDefined(); button!.click(); await fixture.whenStable();
    expect(financial.export).toHaveBeenCalledOnce();
  });
  it('passes the date range and matching companies to Excel and handles financial export failure', async () => {
    const fixture = TestBed.createComponent(AdminReportsPage); await fixture.whenStable(); const page = fixture.componentInstance;
    page.selectedCompanyId.set('two'); page.from.set('2026-12-01'); page.to.set('2026-12-31');
    financial.export.mockRejectedValueOnce(new Error('offline')); await page.exportFinancial();
    expect(financial.export).toHaveBeenCalledWith({ companyIds: ['two'], from: '2026-12-01', to: '2026-12-31', title: 'New Company' });
    expect(page.exportError()).toContain('All data sources'); expect(page.exporting()).toBe(false);
    await page.exportFinancial(); expect(page.exportError()).toBe('');
    financial.export.mockClear(); page.from.set('2027-01-01'); await page.exportFinancial(); expect(financial.export).not.toHaveBeenCalled();
  });
  it('escapes CSV quotes and protects spreadsheet formulas', () => {
    expect(csvCell('Company, "A"')).toBe('"Company, ""A"""'); expect(csvCell('=1+1')).toBe('"\'=1+1"');
  });
  it('selects the exact company ID, keeps all options after filtering, and clears the selection', async () => {
    companies.list.mockReturnValue(of([{ id: 'one', name: 'Same Name', status: 'approved' }, { id: 'two', name: 'Same Name', status: 'pending' }]));
    const fixture = TestBed.createComponent(AdminReportsPage); await fixture.whenStable();
    const select = fixture.nativeElement.querySelector('.report-filter select') as HTMLSelectElement;
    expect(Array.from(select.options).map(option => option.value)).toEqual(['', 'one', 'two']);
    select.value = 'two'; select.dispatchEvent(new Event('change')); fixture.detectChanges();
    expect(fixture.componentInstance.companySummaries().map(company => company.id)).toEqual(['two']);
    expect(select.options).toHaveLength(3);
    await fixture.componentInstance.exportFinancial();
    expect(financial.export).toHaveBeenCalledWith(expect.objectContaining({ companyIds: ['two'], title: 'Same Name' }));
    const clear = Array.from(fixture.nativeElement.querySelectorAll('.report-filter button') as NodeListOf<HTMLButtonElement>).find(button => button.textContent?.trim() === 'Clear');
    clear!.click(); fixture.detectChanges();
    expect(select.value).toBe(''); expect(fixture.componentInstance.companySummaries()).toHaveLength(2);
  });

});
