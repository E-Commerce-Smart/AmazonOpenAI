import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { ProviderHomePage } from './provider-home.page';

const NEW_REQUEST = { id: 'b1', refName: 'Sunset Pavilion', kind: 'venue', guests: 80, date: '2099-01-10', status: 'pending', price: { total: 1800, currency: 'JOD' } };
const OFFER = { id: 's1', status: 'published', rating: { average: 4.5, count: 2 } };

function setup(options: { companyId?: string | null; bookings?: unknown; fail?: boolean } = {}) {
  const read = (rows: unknown[]) => ({ list: () => (options.fail ? throwError(() => new Error('network')) : of(rows)) });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ companyId: options.companyId === undefined ? 'c1' : options.companyId }) } },
      { provide: ServicesRepository, useValue: read([OFFER]) },
      { provide: VenuesRepository, useValue: read([]) },
      { provide: CateringRepository, useValue: read([]) },
      { provide: BookingsRepository, useValue: read((options.bookings as unknown[]) ?? [NEW_REQUEST]) },
    ],
  });
  const fixture = TestBed.createComponent(ProviderHomePage);
  return fixture;
}

async function render(fixture: ReturnType<typeof setup>): Promise<HTMLElement> {
  fixture.detectChanges();
  // The page loads through a plain promise, which whenStable() does not wait for: let one timer tick pass.
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ProviderHomePage', () => {
  it('shows the counts and the new request of the provider', async () => {
    const page = await render(setup());
    expect(page.textContent).toContain('New requests');
    expect(page.textContent).toContain('Sunset Pavilion');
    expect(page.querySelector('.stat.attention')).not.toBeNull();
    expect(page.textContent).toContain('4.5');
  });

  it('shows friendly empty texts when there are no bookings', async () => {
    const page = await render(setup({ bookings: [] }));
    expect(page.textContent).toContain('No new requests');
    expect(page.textContent).toContain('Nothing booked yet');
    expect(page.querySelector('.stat.attention')).toBeNull();
  });

  it('links to the pages of the provider area', async () => {
    const page = await render(setup());
    const links = [...page.querySelectorAll('nav.links a')].map((link) => link.getAttribute('href'));
    expect(links).toEqual(['/provider/services', '/provider/bookings', '/provider/calendar', '/provider/reports', '/provider/profile']);
  });

  it('explains when the account has no company', async () => {
    const page = await render(setup({ companyId: null }));
    expect(page.textContent).toContain('not linked to a company');
  });

  it('shows an error with a retry when loading fails', async () => {
    const page = await render(setup({ fail: true }));
    expect(page.textContent).toContain('We could not load your dashboard');
  });
});
