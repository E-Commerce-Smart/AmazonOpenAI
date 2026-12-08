import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@data/models/user.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { AuthError } from './auth-error';
import { AuthService, type RegisterInput } from './auth.service';
import { FirebaseAuthApi } from './firebase-auth.api';

// A fake Firebase: no network, no module mocking. `authListener` is the function AuthService gave to onChange.
const firebase = {
  authListener: null as null | ((user: unknown) => Promise<void>),
  onChange: vi.fn(),
  createAccount: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithGoogle: vi.fn(),
  sendPasswordReset: vi.fn(),
  signOut: vi.fn(),
  deleteAccount: vi.fn(),
  setDisplayName: vi.fn(),
};

const FIREBASE_USER = { uid: 'uid-1', email: 'lina@example.com', displayName: 'Lina' };

function makeUser(changes: Partial<User> = {}): User {
  return {
    id: 'user-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    uid: 'uid-1',
    email: 'lina@example.com',
    displayName: 'Lina',
    role: 'customer',
    status: 'active',
    preferences: { language: 'en', currency: 'JOD' },
    biometric: { passkeyEnabled: false, faceEnabled: false },
    ...changes,
  };
}

function customerInput(): RegisterInput {
  return { email: 'lina@example.com', password: 'secret123', displayName: 'Lina', phone: '', role: 'customer' };
}

function companyInput(): RegisterInput {
  return {
    email: 'owner@royal.com',
    password: 'secret123',
    displayName: 'Omar',
    phone: '0791234567',
    role: 'company',
    company: { name: 'Royal Events', city: 'Amman', description: 'Chairs, tables and stages', logoUrl: '' },
  };
}

describe('AuthService', () => {
  const users = { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const companies = { create: vi.fn(), delete: vi.fn() };
  let auth: AuthService;

  beforeEach(() => {
    vi.resetAllMocks();
    firebase.authListener = null;
    firebase.onChange.mockImplementation((listener: (user: unknown) => Promise<void>) => {
      firebase.authListener = listener;
    });
    firebase.createAccount.mockResolvedValue(FIREBASE_USER);
    firebase.signInWithPassword.mockResolvedValue(FIREBASE_USER);
    firebase.signInWithGoogle.mockResolvedValue(FIREBASE_USER);
    firebase.signOut.mockResolvedValue(undefined);
    firebase.deleteAccount.mockResolvedValue(undefined);
    firebase.setDisplayName.mockResolvedValue(undefined);
    users.list.mockReturnValue(of([]));
    users.delete.mockReturnValue(of({}));
    companies.delete.mockReturnValue(of({}));

    TestBed.configureTestingModule({
      providers: [
        { provide: FirebaseAuthApi, useValue: firebase },
        { provide: UsersRepository, useValue: users },
        { provide: CompaniesRepository, useValue: companies },
      ],
    });
    auth = TestBed.inject(AuthService);
  });

  describe('when Firebase reports who is logged in', () => {
    it('loads the profile of the Firebase user and exposes role and status', async () => {
      users.list.mockReturnValue(of([makeUser({ role: 'company', status: 'active' })]));
      await firebase.authListener?.(FIREBASE_USER);
      await auth.whenReady();

      expect(users.list).toHaveBeenCalledWith({ uid: 'uid-1' });
      expect(auth.isAuthenticated()).toBe(true);
      expect(auth.role()).toBe('company');
      expect(auth.isActive()).toBe(true);
    });

    it('treats a pending company as logged in but not active', async () => {
      users.list.mockReturnValue(of([makeUser({ role: 'company', status: 'pending' })]));
      await firebase.authListener?.(FIREBASE_USER);

      expect(auth.isActive()).toBe(false);
    });

    it('clears everything when nobody is logged in', async () => {
      await firebase.authListener?.(null);
      await auth.whenReady();

      expect(auth.profile()).toBeNull();
      expect(auth.isAuthenticated()).toBe(false);
      expect(auth.role()).toBeNull();
    });

    it('does not crash when MockAPI is down: the person simply counts as logged out', async () => {
      users.list.mockReturnValue(throwError(() => ({ status: 500 })));
      await firebase.authListener?.(FIREBASE_USER);

      expect(auth.isAuthenticated()).toBe(false);
    });
  });

  describe('register', () => {
    it('creates an active customer and keeps them logged in', async () => {
      users.create.mockReturnValue(of(makeUser()));

      const profile = await auth.register(customerInput());

      expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ uid: 'uid-1', role: 'customer', status: 'active' }));
      expect(companies.create).not.toHaveBeenCalled();
      expect(firebase.signOut).not.toHaveBeenCalled();
      expect(profile.role).toBe('customer');
      expect(auth.profile()).toEqual(profile);
    });

    it('creates a pending user AND a pending company, links them, and signs the company out', async () => {
      users.create.mockReturnValue(of(makeUser({ role: 'company', status: 'pending' })));
      companies.create.mockReturnValue(of({ id: 'company-1' }));
      users.update.mockReturnValue(of(makeUser({ role: 'company', status: 'pending', companyId: 'company-1' })));

      const profile = await auth.register(companyInput());

      expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ role: 'company', status: 'pending', phone: '0791234567' }));
      expect(companies.create).toHaveBeenCalledWith(expect.objectContaining({ ownerUserId: 'user-1', name: 'Royal Events', status: 'pending' }));
      expect(users.update).toHaveBeenCalledWith('user-1', { companyId: 'company-1' });
      expect(firebase.signOut).toHaveBeenCalled();
      expect(profile.companyId).toBe('company-1');
    });

    it('never accepts the role admin, and does not even touch Firebase', async () => {
      // Company details are included on purpose, so only the role check can stop this request.
      const sneakyInput = { ...companyInput(), role: 'admin' } as unknown as RegisterInput;

      await expect(auth.register(sneakyInput)).rejects.toThrow('cannot be chosen');

      expect(firebase.createAccount).not.toHaveBeenCalled();
      expect(users.create).not.toHaveBeenCalled();
    });

    it('refuses a company without company details', async () => {
      await expect(auth.register({ ...companyInput(), company: undefined })).rejects.toThrow();

      expect(firebase.createAccount).not.toHaveBeenCalled();
    });

    it('removes the Firebase account when MockAPI fails, so the person can try again', async () => {
      users.create.mockReturnValue(throwError(() => ({ status: 500 })));

      await expect(auth.register(customerInput())).rejects.toMatchObject({ code: 'unknown' });

      expect(firebase.deleteAccount).toHaveBeenCalledWith(FIREBASE_USER);
    });

    it('removes the saved user and the Firebase account when the company cannot be saved', async () => {
      users.create.mockReturnValue(of(makeUser({ role: 'company', status: 'pending' })));
      companies.create.mockReturnValue(throwError(() => ({ status: 0 })));

      await expect(auth.register(companyInput())).rejects.toMatchObject({ code: 'network' });

      expect(users.delete).toHaveBeenCalledWith('user-1');
      expect(firebase.deleteAccount).toHaveBeenCalledWith(FIREBASE_USER);
    });

    it('says the email is already registered', async () => {
      firebase.createAccount.mockRejectedValue({ code: 'auth/email-already-in-use' });

      await expect(auth.register(customerInput())).rejects.toMatchObject({ code: 'email-in-use' });

      expect(users.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('logs in an active user and exposes the profile', async () => {
      users.list.mockReturnValue(of([makeUser()]));

      const profile = await auth.login('lina@example.com', 'secret123');

      expect(profile.id).toBe('user-1');
      expect(auth.profile()?.id).toBe('user-1');
    });

    it('gives ONE generic error for a wrong password or an unknown email', async () => {
      for (const firebaseCode of ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found']) {
        firebase.signInWithPassword.mockRejectedValue({ code: firebaseCode });
        await expect(auth.login('a@b.com', 'whatever1')).rejects.toMatchObject({ code: 'wrong-credentials' });
      }
    });

    it('blocks a pending company, signs it out and explains why', async () => {
      users.list.mockReturnValue(of([makeUser({ role: 'company', status: 'pending' })]));

      await expect(auth.login('owner@royal.com', 'secret123')).rejects.toMatchObject({ code: 'pending-approval' });

      expect(firebase.signOut).toHaveBeenCalled();
      expect(auth.profile()).toBeNull();
    });

    it('blocks suspended and rejected accounts', async () => {
      users.list.mockReturnValue(of([makeUser({ status: 'suspended' })]));
      await expect(auth.login('a@b.com', 'secret123')).rejects.toMatchObject({ code: 'suspended' });

      users.list.mockReturnValue(of([makeUser({ status: 'rejected' })]));
      await expect(auth.login('a@b.com', 'secret123')).rejects.toMatchObject({ code: 'rejected' });
    });

    it('reports a network problem', async () => {
      firebase.signInWithPassword.mockRejectedValue({ code: 'auth/network-request-failed' });

      const error = await auth.login('a@b.com', 'secret123').catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(AuthError);
      expect(error).toMatchObject({ code: 'network' });
    });
  });

  describe('Google login', () => {
    it('creates an active customer profile on the very first login', async () => {
      users.create.mockReturnValue(of(makeUser()));

      await auth.loginWithGoogle();

      expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ uid: 'uid-1', role: 'customer', status: 'active' }));
    });

    it('reuses the profile of a returning person', async () => {
      users.list.mockReturnValue(of([makeUser()]));

      await auth.loginWithGoogle();

      expect(users.create).not.toHaveBeenCalled();
    });

    it('stays quiet-friendly when the person closes the Google window', async () => {
      firebase.signInWithGoogle.mockRejectedValue({ code: 'auth/popup-closed-by-user' });

      await expect(auth.loginWithGoogle()).rejects.toMatchObject({ code: 'cancelled' });
    });
  });

  describe('resetPassword', () => {
    it('sends the reset email', async () => {
      firebase.sendPasswordReset.mockResolvedValue(undefined);

      await auth.resetPassword('lina@example.com');

      expect(firebase.sendPasswordReset).toHaveBeenCalledWith('lina@example.com');
    });

    it('says nothing special for an unknown email (nobody can find out who has an account)', async () => {
      firebase.sendPasswordReset.mockRejectedValue({ code: 'auth/user-not-found' });

      await expect(auth.resetPassword('nobody@example.com')).resolves.toBeUndefined();
    });

    it('still reports a network problem', async () => {
      firebase.sendPasswordReset.mockRejectedValue({ code: 'auth/network-request-failed' });

      await expect(auth.resetPassword('lina@example.com')).rejects.toMatchObject({ code: 'network' });
    });
  });

  it('logout signs out of Firebase', async () => {
    await auth.logout();

    expect(firebase.signOut).toHaveBeenCalled();
  });
});
