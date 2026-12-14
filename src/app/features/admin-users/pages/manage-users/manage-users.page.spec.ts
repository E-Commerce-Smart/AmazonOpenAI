// Tests of page #52 Manage Users.
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { User } from '@data/models/user.model';
import { NotificationService } from '@core/notifications';
import { UsersRepository } from '@data/repositories/users.repository';
import { availableAction, filterUsers, statusMessage } from '../../services/manage-users.logic';
import { ManageUsersPage } from './manage-users.page';

function makeUser(changes: Partial<User> = {}): User {
  return {
    id: 'u1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    uid: 'firebase-1',
    email: 'sara@example.com',
    displayName: 'Sara Ali',
    role: 'customer',
    status: 'active',
    preferences: { language: 'en', currency: 'JOD' },
    biometric: { passkeyEnabled: false, faceEnabled: false },
    ...changes,
  };
}

const NO_FILTERS = { search: '', role: '' as const, status: '' as const };

async function createPage(options: { users?: User[]; listResult?: unknown; notifySaved?: boolean } = {}) {
  const update = vi.fn().mockReturnValue(of({}));
  const notify = vi.fn().mockResolvedValue(options.notifySaved ?? true);
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'admin' }) } },
      { provide: UsersRepository, useValue: { list: () => options.listResult ?? of(options.users ?? []), update } },
      { provide: NotificationService, useValue: { notify } },
    ],
  });
  const fixture = TestBed.createComponent(ManageUsersPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, update, notify, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('manage-users logic', () => {
  const users = [
    makeUser({ id: 'a', displayName: 'Sara Ali', role: 'customer', createdAt: '2026-01-01T00:00:00.000Z' }),
    makeUser({ id: 'b', displayName: 'Omar Shop', email: 'omar@shop.com', role: 'admin', status: 'suspended', createdAt: '2026-02-01T00:00:00.000Z' }),
  ];

  it('searches in name and e-mail', () => {
    expect(filterUsers(users, { ...NO_FILTERS, search: 'omar' }).map((user) => user.id)).toEqual(['b']);
    expect(filterUsers(users, { ...NO_FILTERS, search: 'sara example' }).map((user) => user.id)).toEqual(['a']);
  });

  it('filters by role and status and shows the newest first', () => {
    expect(filterUsers(users, { ...NO_FILTERS, role: 'admin' }).map((user) => user.id)).toEqual(['b']);
    expect(filterUsers(users, { ...NO_FILTERS, status: 'active' }).map((user) => user.id)).toEqual(['a']);
    expect(filterUsers(users, NO_FILTERS).map((user) => user.id)).toEqual(['b', 'a']);
  });

  it('does not list company and provider accounts', () => {
    const accounts = [...users, makeUser({ id: 'c', role: 'company' }), makeUser({ id: 'd', role: 'provider' })];
    expect(filterUsers(accounts, NO_FILTERS).map((user) => user.id)).toEqual(['b', 'a']);
  });

  it('gives suspend to active users, reactivate to suspended users and nothing to pending users', () => {
    expect(availableAction(makeUser(), 'admin')).toBe('suspend');
    expect(availableAction(makeUser({ status: 'suspended' }), 'admin')).toBe('reactivate');
    expect(availableAction(makeUser({ status: 'pending' }), 'admin')).toBeNull();
  });

  it('never lets an admin suspend themselves', () => {
    expect(availableAction(makeUser({ id: 'admin', role: 'admin' }), 'admin')).toBeNull();
  });

  it('puts the reason in the text of the suspended notification', () => {
    const message = statusMessage('suspend', ' Spam messages ');
    expect(message.title).toBe('Your account was suspended');
    expect(message.body).toContain('Reason: Spam messages');
  });

  it('has a friendly text for a reactivated account', () => {
    expect(statusMessage('reactivate', '').title).toBe('Your account is active again');
  });
});

describe('ManageUsersPage', () => {
  it('lists the users in a table', async () => {
    const { text } = await createPage({ users: [makeUser()] });
    expect(text()).toContain('Sara Ali');
    expect(text()).toContain('sara@example.com');
  });

  it('shows the empty state when the search finds nobody', async () => {
    const { page, fixture, text } = await createPage({ users: [makeUser()] });
    page.setSearch('nobody');
    fixture.detectChanges();
    expect(text()).toContain('No users found');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createPage({ listResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load the users.');
  });

  it('suspends a user with a reason and only changes the status', async () => {
    const { page, update, notify } = await createPage({ users: [makeUser()] });
    page.startSuspend(makeUser());
    page.reasonControl.setValue('Sent spam to other users');
    await page.confirmSuspend();
    expect(update).toHaveBeenCalledWith('u1', { status: 'suspended' });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('u1', 'system', 'Your account was suspended', expect.stringContaining('Sent spam to other users'), '/account/profile');
    expect(page.users()[0].status).toBe('suspended');
    expect(page.suspendTarget()).toBeNull();
  });

  it('submits the suspend form from the screen without reloading the page', async () => {
    const { page, fixture, update } = await createPage({ users: [makeUser()] });
    page.startSuspend(makeUser());
    fixture.detectChanges();
    page.reasonControl.setValue('Sent spam to other users');

    const form = (fixture.nativeElement as HTMLElement).querySelector('form') as HTMLFormElement;
    const submit = new Event('submit', { cancelable: true });
    form.dispatchEvent(submit);
    await fixture.whenStable();

    expect(submit.defaultPrevented).toBe(true); // otherwise the browser reloads the page
    expect(update).toHaveBeenCalledWith('u1', { status: 'suspended' });
  });

  it('does not suspend without a reason', async () => {
    const { page, update, notify } = await createPage({ users: [makeUser()] });
    page.startSuspend(makeUser());
    page.reasonControl.setValue('no');
    await page.confirmSuspend();
    expect(update).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    expect(page.reasonControl.touched).toBe(true);
  });

  it('does not suspend the admin who is logged in', async () => {
    const admin = makeUser({ id: 'admin', role: 'admin' });
    const { page, update, notify } = await createPage({ users: [admin] });
    page.startSuspend(admin);
    page.reasonControl.setValue('A good enough reason');
    await page.confirmSuspend();
    expect(update).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('reactivates a suspended user after the confirmation', async () => {
    const suspended = makeUser({ status: 'suspended' });
    const { page, update, notify } = await createPage({ users: [suspended] });
    page.reactivateTarget.set(suspended);
    await page.confirmReactivate();
    expect(update).toHaveBeenCalledWith('u1', { status: 'active' });
    expect(notify).toHaveBeenCalledWith('u1', 'system', 'Your account is active again', expect.any(String), '/account/profile');
  });

  it('still finishes the suspend when the notification could not be saved', async () => {
    const { page, fixture, update, text } = await createPage({ users: [makeUser()], notifySaved: false });
    page.startSuspend(makeUser());
    page.reasonControl.setValue('Sent spam to other users');
    await page.confirmSuspend();
    fixture.detectChanges();
    expect(update).toHaveBeenCalledWith('u1', { status: 'suspended' });
    expect(page.actionError()).toBeNull();
    expect(text()).toContain('Sara Ali was suspended.');
  });

  it('shows a new account at the top without reloading the page', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const older = makeUser({ id: 'a', displayName: 'Older User' });
      const newer = makeUser({ id: 'n', displayName: 'New User', createdAt: '2026-03-01T00:00:00.000Z' });
      const options = { listResult: of([older]) };
      const { page } = await createPage(options);

      options.listResult = of([older, newer]);
      await vi.advanceTimersByTimeAsync(15_000);

      expect(page.visibleUsers().map((user) => user.id)).toEqual(['n', 'a']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the list on screen when a background refresh fails', async () => {
    const options = { listResult: of([makeUser()]) as unknown };
    const { page } = await createPage(options);

    options.listResult = throwError(() => new Error('offline'));
    await page.refresh();

    expect(page.users().length).toBe(1);
    expect(page.loadError()).toBeNull();
  });
});
