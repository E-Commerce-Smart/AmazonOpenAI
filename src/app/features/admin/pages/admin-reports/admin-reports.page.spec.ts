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
  it('escapes CSV quotes and prevents spreadsheet formulas', () => {
    expect(csvCell('Company, "A"')).toBe('"Company, ""A"""');
    expect(csvCell('=1+1')).toBe('"' + "'=1+1" + '"');
    expect(csvCell(100)).toBe('"100"');
  });
});
