import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationService } from '@core/notifications';
import type { User } from '@data/models/user.model';
import { UsersRepository } from '@data/repositories/users.repository';
import { RegisterNotificationsService } from './register-notifications.service';

const customer = { id: 'u1', displayName: 'Lina', role: 'customer' } as User;
const company = { id: 'u2', displayName: 'Lina Events', role: 'company' } as User;
const admins = [{ id: 'a1' }, { id: 'a2' }] as User[];

describe('RegisterNotificationsService', () => {
  const notify = vi.fn();
  const list = vi.fn();

  function createService(): RegisterNotificationsService {
    TestBed.configureTestingModule({
      providers: [
        { provide: NotificationService, useValue: { notify } },
        { provide: UsersRepository, useValue: { list } },
      ],
    });
    return TestBed.inject(RegisterNotificationsService);
  }

  beforeEach(() => {
    notify.mockReset().mockResolvedValue(true);
    list.mockReset().mockReturnValue(of(admins));
  });

  it('welcomes a customer and alerts nobody', async () => {
    await createService().afterSignUp(customer);

    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('u1', 'system', 'Welcome to Smart Event', expect.any(String), '/');
    expect(list).not.toHaveBeenCalled();
  });

  it('welcomes a company and alerts every admin once, with a link to the approval page', async () => {
    await createService().afterSignUp(company);

    expect(list).toHaveBeenCalledWith({ role: 'admin' });
    expect(notify).toHaveBeenCalledTimes(3);
    expect(notify).toHaveBeenCalledWith('a1', 'system', 'New account waiting for approval', expect.stringContaining('Lina Events'), '/admin/companies');
    expect(notify).toHaveBeenCalledWith('a2', 'system', 'New account waiting for approval', expect.stringContaining('Lina Events'), '/admin/companies');
  });

  it('still finishes when the admins cannot be read', async () => {
    list.mockReturnValue(throwError(() => new Error('offline')));

    await expect(createService().afterSignUp(company)).resolves.toBeUndefined();

    expect(notify).toHaveBeenCalledTimes(1); // only the welcome
  });

  it('still finishes when a notification could not be saved', async () => {
    notify.mockResolvedValue(false);

    await expect(createService().afterSignUp(company)).resolves.toBeUndefined();
  });
});
