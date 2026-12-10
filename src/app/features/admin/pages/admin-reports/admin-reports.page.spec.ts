import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { UsersRepository } from '@data/repositories/users.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { AdminReportsPage, csvCell } from './admin-reports.page';

describe('AdminReportsPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [UsersRepository, CompaniesRepository, OrdersRepository, RentalsRepository, BookingsRepository, PaymentsRepository].map(provide => ({ provide, useValue: { list: () => of([]) } })) }));
  it('includes both range boundaries and rejects reversed ranges', async () => {
    const fixture = TestBed.createComponent(AdminReportsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.from.set('2027-01-01'); page.to.set('2027-01-31');
    expect(page.inRange('2027-01-01T10:00:00Z')).toBe(true);
    expect(page.inRange('2027-01-31T22:00:00Z')).toBe(true);
    expect(page.inRange('2027-02-01')).toBe(false);
    page.from.set('2027-02-01');
    expect(page.invalidRange()).toBe(true);
    expect(page.inRange('2027-01-31')).toBe(false);
  });
  it('applies a valid draft range to the monthly chart and keeps the last range when dates are reversed', async () => {
    TestBed.overrideProvider(OrdersRepository, { useValue: { list: () => of([
      { createdAt: '2026-11-04', status: 'pending' },
      { createdAt: '2026-12-04', status: 'pending' },
      { createdAt: '2026-12-10', status: 'pending' },
    ]) } });
    const fixture = TestBed.createComponent(AdminReportsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    expect(page.monthlyOrders()).toEqual([{ month: '2026-11', count: 1 }, { month: '2026-12', count: 2 }]);
    page.draftFrom.set('2026-12-01');
    page.draftTo.set('2026-12-31');
    expect(page.visibleOrders()).toHaveLength(3);
    page.applyRange();
    expect(page.monthlyOrders()).toEqual([{ month: '2026-12', count: 2 }]);
    page.draftFrom.set('2027-01-01');
    page.applyRange();
    expect(page.invalidDraftRange()).toBe(true);
    expect(page.from()).toBe('2026-12-01');
    expect(page.visibleOrders()).toHaveLength(2);
  });
  it('escapes CSV quotes and prevents spreadsheet formulas', () => {
    expect(csvCell('Company, "A"')).toBe('"Company, ""A"""');
    expect(csvCell('=1+1')).toBe('"' + "'=1+1" + '"');
    expect(csvCell(100)).toBe('"100"');
  });
});
