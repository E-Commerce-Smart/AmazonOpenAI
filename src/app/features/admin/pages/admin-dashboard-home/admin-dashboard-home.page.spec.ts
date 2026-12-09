import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { UsersRepository } from '@data/repositories/users.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { AdminDashboardHomePage } from './admin-dashboard-home.page';

describe('AdminDashboardHomePage', () => {
  const users = { list: vi.fn() };
  beforeEach(() => {
    users.list.mockReturnValue(of([{ id: 'user' }]));
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: UsersRepository, useValue: users },
      ...[CompaniesRepository, ProductsRepository, ServicesRepository, OrdersRepository, RentalsRepository, BookingsRepository, PaymentsRepository].map(provide => ({ provide, useValue: { list: () => of([]) } })),
    ] });
  });
  it('shows counts from repository results and empty pending companies', async () => {
    const fixture = TestBed.createComponent(AdminDashboardHomePage);
    await fixture.whenStable();
    expect(fixture.componentInstance.counts().find(item => item.label === 'Users')?.count).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('No pending companies');
  });
  it('renders and recovers from a failed load', async () => {
    users.list.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(AdminDashboardHomePage);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not load platform statistics');
    users.list.mockReturnValue(of([]));
    await fixture.componentInstance.load();
    await fixture.whenStable();
    expect(fixture.componentInstance.error()).toBe('');
  });
});
