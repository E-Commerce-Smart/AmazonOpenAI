import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { FinancialReportsPage } from './financial-reports.page';

describe('FinancialReportsPage', () => {
  it('filters a single payment day by revenue type and currency', async () => {
    TestBed.configureTestingModule({
      imports: [FinancialReportsPage],
      providers: [
        { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ companyId: 'company-1' }) } },
        { provide: OrdersRepository, useValue: { list: () => of([
          { id: 'order-1', totals: { currency: 'JOD', total: 50 } },
          { id: 'order-2', totals: { currency: 'USD', total: 90 } },
        ]) } },
        { provide: RentalsRepository, useValue: { list: () => of([{ id: 'rent-1', currency: 'JOD', rentCost: 25 }]) } },
        { provide: BookingsRepository, useValue: { list: () => of([]) } },
        { provide: PaymentsRepository, useValue: { list: () => of([{
          status: 'paid', paidAt: '2026-12-08T10:00:00Z',
          targets: [{ type: 'order', id: 'order-1' }, { type: 'order', id: 'order-2' }, { type: 'rental', id: 'rent-1' }],
        }]) } },
      ],
    });
    const fixture = TestBed.createComponent(FinancialReportsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    const report = fixture.nativeElement as HTMLElement;
    page.rangeForm.patchValue({ startDate: '2026-12-08', endDate: '2026-12-08', type: 'rentals' });
    page.applyRange();
    fixture.detectChanges();
    expect(report.querySelector('thead')?.textContent).toContain('Rentals');
    expect(report.querySelector('thead')?.textContent).not.toContain('Sales');
    expect(page.totals().total).toBe(25);

    page.rangeForm.patchValue({ currency: 'USD', type: 'sales' });
    page.applyRange();
    expect(page.totals().total).toBe(90);
    page.rangeForm.patchValue({ endDate: '2026-12-07' });
    page.applyRange();
    expect(page.rangeForm.hasError('dateRange')).toBe(true);
    expect(page.activeRange().endDate).toBe('2026-12-08');
  });
});
