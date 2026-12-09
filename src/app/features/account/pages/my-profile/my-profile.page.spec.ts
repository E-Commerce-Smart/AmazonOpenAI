// Tests of page #38 My Profile.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { buildProfileChanges, canManageCompany, countActivity } from '../../services/my-profile.logic';
import { MyProfilePage } from './my-profile.page';

function makeUser(changes: Record<string, unknown> = {}) {
  return {
    id: 'u1',
    uid: 'firebase-1',
    email: 'sara@example.com',
    displayName: 'Sara',
    role: 'customer',
    status: 'active',
    preferences: { language: 'en', currency: 'JOD' },
    biometric: { passkeyEnabled: false, faceEnabled: false },
    ...changes,
  };
}

async function createPage(options: { user?: unknown; ordersResult?: unknown; updateResult?: unknown } = {}) {
  const user = options.user === undefined ? makeUser() : options.user;
  const update = vi.fn().mockImplementation((_id, changes) => options.updateResult ?? of({ ...(user as object), ...changes }));
  const resetPassword = vi.fn().mockResolvedValue(undefined);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => user, resetPassword } },
      { provide: UsersRepository, useValue: { update } },
      { provide: OrdersRepository, useValue: { list: () => options.ordersResult ?? of([{}, {}]) } },
      { provide: RentalsRepository, useValue: { list: () => of([{}]) } },
      { provide: BookingsRepository, useValue: { list: () => of([]) } },
      { provide: EventsRepository, useValue: { list: () => of([{}, {}, {}]) } },
    ],
  });
  const fixture = TestBed.createComponent(MyProfilePage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, update, resetPassword, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('my-profile logic', () => {
  it('saves only the allowed fields (never role, status or companyId)', () => {
    const changes = buildProfileChanges(makeUser() as never, { displayName: '  Sara A  ', phone: '', avatarUrl: '', language: 'ar' });
    expect(Object.keys(changes).sort()).toEqual(['avatarUrl', 'displayName', 'phone', 'preferences']);
    expect(changes.displayName).toBe('Sara A');
    expect(changes.preferences).toEqual({ language: 'ar', currency: 'JOD' });
  });

  it('counts missing lists as zero', () => {
    expect(countActivity([{}], null, [], [{}, {}])).toEqual({ orders: 1, rentals: 0, bookings: 0, events: 2 });
  });

  it('shows the company link only for company and provider users', () => {
    expect(canManageCompany(makeUser({ role: 'company' }) as never)).toBe(true);
    expect(canManageCompany(makeUser({ role: 'provider' }) as never)).toBe(true);
    expect(canManageCompany(makeUser() as never)).toBe(false);
  });
});

describe('MyProfilePage', () => {
  it('shows the user data and the activity counts', async () => {
    const { text, page } = await createPage();
    expect(text()).toContain('sara@example.com');
    expect(page.form.controls.displayName.value).toBe('Sara');
    expect(page.activity()).toEqual({ orders: 2, rentals: 1, bookings: 0, events: 3 });
  });

  it('links to My Addresses and My Reviews', async () => {
    const { fixture } = await createPage();
    const links = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('a')).map((link) => link.getAttribute('href'));
    expect(links).toContain('/account/addresses');
    expect(links).toContain('/account/reviews');
  });

  it('saves the changed name and shows a message', async () => {
    const { page, update, text, fixture } = await createPage();
    page.form.controls.displayName.setValue('Sara Ali');
    await page.save();
    fixture.detectChanges();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][1]).not.toHaveProperty('role');
    expect(page.user()?.displayName).toBe('Sara Ali');
    expect(text()).toContain('Your profile was saved.');
  });

  it('sends nothing when the form is not valid', async () => {
    const { page, update } = await createPage();
    page.form.controls.displayName.setValue('');
    page.form.controls.avatarUrl.setValue('not a link');
    await page.save();
    expect(update).not.toHaveBeenCalled();
    expect(page.form.controls.displayName.touched).toBe(true);
  });

  it('shows an error when saving fails', async () => {
    const { page, fixture, text } = await createPage({ updateResult: throwError(() => new Error('offline')) });
    page.form.controls.displayName.setValue('Sara Ali');
    await page.save();
    fixture.detectChanges();
    expect(text()).toContain('We could not save your profile.');
  });

  it('shows the error state when the activity cannot be loaded', async () => {
    const { text } = await createPage({ ordersResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load your profile.');
  });

  it('asks for a login when there is no user', async () => {
    const { text } = await createPage({ user: null });
    expect(text()).toContain('Please log in');
  });

  it('sends the password e-mail through AuthService', async () => {
    const { page, resetPassword } = await createPage();
    await page.sendPasswordEmail();
    expect(resetPassword).toHaveBeenCalledWith('sara@example.com');
    expect(page.passwordMessage()).toContain('Check your inbox');
  });
});
