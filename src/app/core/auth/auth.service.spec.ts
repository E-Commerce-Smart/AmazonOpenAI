import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RealtimeDbService } from '@core/firebase';
import type { User } from '@data/models/user.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { AuthError } from './auth-error';
import { AuthService, type RegisterInput } from './auth.service';
import { BiometricDeviceStore } from './biometric-device-store';
import { FaceUnlockService } from './face-unlock.service';
import { FirebaseAuthApi } from './firebase-auth.api';
import { WebAuthnApi } from './webauthn.api';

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

// A fake sensor: no real fingerprint or camera is needed.
const webAuthn = {
  isSupported: vi.fn(),
  relyingPartyId: vi.fn(),
  createPasskey: vi.fn(),
  verifyPasskey: vi.fn(),
};

// A fake face unlock: no camera and no models are needed.
const faceUnlock = { isSupported: vi.fn(), enable: vi.fn(), unlock: vi.fn(), remove: vi.fn() };

// A fake Realtime Database for the passkeys.
const database = { read: vi.fn(), write: vi.fn(), update: vi.fn() };

const PASSKEY_RESPONSE = { id: 'credential-1', rawId: 'credential-1', type: 'public-key', response: { publicKey: 'public-key-text', transports: ['internal'] } };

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
    webAuthn.isSupported.mockReturnValue(true);
    webAuthn.relyingPartyId.mockReturnValue('localhost');
    faceUnlock.isSupported.mockReturnValue(true);
    faceUnlock.enable.mockResolvedValue(undefined);
    faceUnlock.unlock.mockResolvedValue(undefined);
    database.read.mockResolvedValue(null);
    database.write.mockResolvedValue(undefined);
    database.update.mockResolvedValue(undefined);
    localStorage.clear();
    users.list.mockReturnValue(of([]));
    users.delete.mockReturnValue(of({}));
    companies.delete.mockReturnValue(of({}));

    TestBed.configureTestingModule({
      providers: [
        { provide: FirebaseAuthApi, useValue: firebase },
        { provide: UsersRepository, useValue: users },
        { provide: CompaniesRepository, useValue: companies },
        { provide: WebAuthnApi, useValue: webAuthn },
        { provide: RealtimeDbService, useValue: database },
        { provide: FaceUnlockService, useValue: faceUnlock },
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

    it('does not crash when the database is down: the person simply counts as logged out', async () => {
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

    it('creates a pending user AND a pending company, links them, and keeps the sign-up session open for the passkey / face step', async () => {
      users.create.mockReturnValue(of(makeUser({ role: 'company', status: 'pending' })));
      companies.create.mockReturnValue(of({ id: 'company-1' }));
      users.update.mockReturnValue(of(makeUser({ role: 'company', status: 'pending', companyId: 'company-1' })));

      const profile = await auth.register(companyInput());

      expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ role: 'company', status: 'pending', phone: '0791234567' }));
      expect(companies.create).toHaveBeenCalledWith(expect.objectContaining({ ownerUserId: 'user-1', name: 'Royal Events', status: 'pending' }));
      expect(users.update).toHaveBeenCalledWith('user-1', { companyId: 'company-1' });
      expect(firebase.signOut).not.toHaveBeenCalled();
      expect(auth.isAuthenticated()).toBe(false); // pending: the app does not treat it as logged in
      expect(profile.companyId).toBe('company-1');
    });

    describe('finishSetup (the last step of a company sign-up)', () => {
      async function registerCompany(): Promise<void> {
        users.create.mockReturnValue(of(makeUser({ role: 'company', status: 'pending' })));
        companies.create.mockReturnValue(of({ id: 'company-1' }));
        users.update.mockReturnValue(of(makeUser({ role: 'company', status: 'pending', companyId: 'company-1' })));
        await auth.register(companyInput());
        await firebase.authListener?.(FIREBASE_USER);
      }

      it('signs the company out when it skipped the passkey and the face', async () => {
        await registerCompany();

        await auth.finishSetup();

        expect(firebase.signOut).toHaveBeenCalled();
      });

      it('lets the company turn on a passkey before it is approved, then locks the session instead of ending it', async () => {
        await registerCompany();
        webAuthn.createPasskey.mockResolvedValue(PASSKEY_RESPONSE);
        users.update.mockReturnValue(of(makeUser({ role: 'company', status: 'pending', biometric: { passkeyEnabled: true, faceEnabled: false } })));

        await auth.enablePasskey();

        expect(database.write).toHaveBeenCalledWith('passkeys/uid-1/credential-1', expect.anything());
        expect(auth.isAuthenticated()).toBe(false); // still not logged in for the app
        await auth.finishSetup();
        expect(firebase.signOut).not.toHaveBeenCalled(); // kept (locked) so the passkey can unlock it once approved
        expect(auth.canUnlockWithPasskey()).toBe(true);
      });

      it('lets the company turn on the face before it is approved', async () => {
        await registerCompany();
        users.update.mockReturnValue(of(makeUser({ role: 'company', status: 'pending', biometric: { passkeyEnabled: false, faceEnabled: true } })));

        await auth.enableFaceUnlock();

        expect(faceUnlock.enable).toHaveBeenCalledWith('uid-1', {});
        expect(auth.isAuthenticated()).toBe(false);
        expect(auth.canUnlockWithFace()).toBe(true);
      });

      it('does nothing when no sign-up is waiting for its last step', async () => {
        await auth.finishSetup();

        expect(firebase.signOut).not.toHaveBeenCalled();
      });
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
  describe('isSavedAccount (does the passkey / face on this browser belong to this email?)', () => {
    it('is true for the same email, whatever the letter case or spaces', async () => {
      users.list.mockReturnValue(of([makeUser()]));
      await auth.login('lina@example.com', 'secret123');
      await firebase.authListener?.(FIREBASE_USER);
      webAuthn.createPasskey.mockResolvedValue(PASSKEY_RESPONSE);
      users.update.mockReturnValue(of(makeUser({ biometric: { passkeyEnabled: true, faceEnabled: false } })));
      await auth.enablePasskey();

      expect(auth.isSavedAccount('lina@example.com')).toBe(true);
      expect(auth.isSavedAccount('  Lina@Example.com ')).toBe(true);
      expect(auth.isSavedAccount('someone@else.com')).toBe(false);
    });

    it('is false when this browser saved nothing', () => {
      expect(auth.isSavedAccount('lina@example.com')).toBe(false);
    });
  });

  describe('fingerprint / Face ID (passkeys)', () => {
    /** Logs a customer in with the password, so there is a profile and a Firebase user. */
    async function loginAsCustomer(): Promise<void> {
      users.list.mockReturnValue(of([makeUser()]));
      await auth.login('lina@example.com', 'secret123');
      await firebase.authListener?.(FIREBASE_USER);
    }

    async function enableOnThisDevice(): Promise<void> {
      webAuthn.createPasskey.mockResolvedValue(PASSKEY_RESPONSE);
      users.update.mockReturnValue(of(makeUser({ biometric: { passkeyEnabled: true, faceEnabled: false } })));
      await auth.enablePasskey();
    }

    /** A second AuthService, made while the browser says "no WebAuthn". */
    function createAuthOnBrowserWithoutPasskeys(): AuthService {
      webAuthn.isSupported.mockReturnValue(false);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: FirebaseAuthApi, useValue: firebase },
          { provide: UsersRepository, useValue: users },
          { provide: CompaniesRepository, useValue: companies },
          { provide: WebAuthnApi, useValue: webAuthn },
          { provide: RealtimeDbService, useValue: database },
        { provide: FaceUnlockService, useValue: faceUnlock },
        ],
      });
      return TestBed.inject(AuthService);
    }

    it('is supported when the browser says so, and not when it does not', () => {
      expect(auth.passkeySupported()).toBe(true);
      expect(createAuthOnBrowserWithoutPasskeys().passkeySupported()).toBe(false);
    });

    describe('enablePasskey', () => {
      it('saves the passkey under passkeys/<uid>/<credentialId> and marks the user', async () => {
        await loginAsCustomer();

        await enableOnThisDevice();

        expect(database.write).toHaveBeenCalledWith(
          'passkeys/uid-1/credential-1',
          expect.objectContaining({ credentialId: 'credential-1', publicKey: 'public-key-text', counter: 0, transports: ['internal'], lastUsedAt: null }),
        );
        expect(users.update).toHaveBeenCalledWith('user-1', { biometric: { passkeyEnabled: true, faceEnabled: false } });
        expect(auth.profile()?.biometric.passkeyEnabled).toBe(true);
        expect(auth.canUnlockWithPasskey()).toBe(true);
      });

      it('asks the device with a challenge, the user id and the passkeys that already exist', async () => {
        await loginAsCustomer();
        database.read.mockResolvedValue({ 'older-credential': {} });

        await enableOnThisDevice();

        const options = webAuthn.createPasskey.mock.calls[0][0];
        expect(options.rp.id).toBe('localhost');
        expect(options.challenge.length).toBeGreaterThan(20);
        expect(options.excludeCredentials).toEqual([{ id: 'older-credential', type: 'public-key' }]);
        expect(options.authenticatorSelection.userVerification).toBe('required');
      });

      it('refuses when nobody is logged in', async () => {
        await expect(auth.enablePasskey()).rejects.toMatchObject({ code: 'passkey-not-set-up' });
        expect(webAuthn.createPasskey).not.toHaveBeenCalled();
      });

      it('refuses when the browser cannot do it', async () => {
        users.list.mockReturnValue(of([makeUser()]));
        const unsupportedAuth = createAuthOnBrowserWithoutPasskeys();
        await firebase.authListener?.(FIREBASE_USER);

        await expect(unsupportedAuth.enablePasskey()).rejects.toMatchObject({ code: 'passkey-unavailable' });
      });

      it('says "cancelled" (and saves nothing) when the person closes the prompt', async () => {
        await loginAsCustomer();
        webAuthn.createPasskey.mockRejectedValue(Object.assign(new Error('closed'), { name: 'NotAllowedError' }));

        await expect(auth.enablePasskey()).rejects.toMatchObject({ code: 'cancelled' });
        expect(database.write).not.toHaveBeenCalled();
        expect(auth.canUnlockWithPasskey()).toBe(false);
      });

      it('fails clearly when the device does not hand over a public key', async () => {
        await loginAsCustomer();
        webAuthn.createPasskey.mockResolvedValue({ ...PASSKEY_RESPONSE, response: {} });

        await expect(auth.enablePasskey()).rejects.toMatchObject({ code: 'passkey-failed' });
        expect(database.write).not.toHaveBeenCalled();
      });
    });

    describe('logout and unlock', () => {
      it('keeps the Firebase session locked after logout when a passkey exists, and shows the person as logged out', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();

        await auth.logout();

        expect(firebase.signOut).not.toHaveBeenCalled();
        expect(auth.isAuthenticated()).toBe(false);
        expect(auth.profile()).toBeNull();
        expect(auth.canUnlockWithPasskey()).toBe(true);
        expect(auth.savedAccountEmail()).toBe('lina@example.com');
      });

      it('really signs out when no passkey was enabled', async () => {
        await loginAsCustomer();

        await auth.logout();

        expect(firebase.signOut).toHaveBeenCalled();
      });

      it('stays logged out after a page reload while locked, until the sensor unlocks it', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();
        await auth.logout();
        users.list.mockClear();

        await firebase.authListener?.(FIREBASE_USER); // what Firebase does on reload: the saved session comes back

        expect(users.list).not.toHaveBeenCalled();
        expect(auth.isAuthenticated()).toBe(false);
      });

      it('unlocks the saved session after the sensor checked the person', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();
        await auth.logout();
        database.read.mockResolvedValue({ credentialId: 'credential-1' });
        webAuthn.verifyPasskey.mockResolvedValue({ id: 'credential-1' });

        const profile = await auth.loginWithPasskey();

        expect(webAuthn.verifyPasskey.mock.calls[0][0].allowCredentials).toEqual([{ id: 'credential-1', type: 'public-key' }]);
        expect(database.update).toHaveBeenCalledWith('passkeys/uid-1/credential-1', { lastUsedAt: expect.any(String) });
        expect(profile.uid).toBe('uid-1');
        expect(auth.isAuthenticated()).toBe(true);
      });

      it('stays unlocked after a reload once the sensor unlocked it', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();
        await auth.logout();
        database.read.mockResolvedValue({ credentialId: 'credential-1' });
        webAuthn.verifyPasskey.mockResolvedValue({ id: 'credential-1' });
        await auth.loginWithPasskey();
        users.list.mockClear();

        await firebase.authListener?.(FIREBASE_USER);

        expect(users.list).toHaveBeenCalledWith({ uid: 'uid-1' });
        expect(auth.isAuthenticated()).toBe(true);
      });

      it('does not unlock when the sensor check fails or is cancelled', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();
        await auth.logout();
        database.read.mockResolvedValue({ credentialId: 'credential-1' });
        webAuthn.verifyPasskey.mockRejectedValue(Object.assign(new Error('closed'), { name: 'NotAllowedError' }));

        await expect(auth.loginWithPasskey()).rejects.toMatchObject({ code: 'cancelled' });
        expect(auth.isAuthenticated()).toBe(false);
      });

      it('does not unlock when the passkey was removed from the database', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();
        await auth.logout();
        database.read.mockResolvedValue(null);

        await expect(auth.loginWithPasskey()).rejects.toMatchObject({ code: 'passkey-not-set-up' });
        expect(webAuthn.verifyPasskey).not.toHaveBeenCalled();
        expect(auth.isAuthenticated()).toBe(false);
      });

      it('does not unlock a suspended account, and signs it out', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();
        await auth.logout();
        database.read.mockResolvedValue({ credentialId: 'credential-1' });
        webAuthn.verifyPasskey.mockResolvedValue({ id: 'credential-1' });
        users.list.mockReturnValue(of([makeUser({ status: 'suspended' })]));

        await expect(auth.loginWithPasskey()).rejects.toMatchObject({ code: 'suspended' });
        expect(firebase.signOut).toHaveBeenCalled();
      });

      it('asks the person to enable it first when this browser has no passkey', async () => {
        await expect(auth.loginWithPasskey()).rejects.toMatchObject({ code: 'passkey-not-set-up' });
        expect(webAuthn.verifyPasskey).not.toHaveBeenCalled();
      });

      it('a password login unlocks the app too', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();
        await auth.logout();

        await auth.login('lina@example.com', 'secret123');

        expect(auth.isAuthenticated()).toBe(true);
        expect(JSON.parse(localStorage.getItem('smart-event.biometric-device') ?? '{}').isLocked).toBe(false);
      });
    });

    describe('signOutCompletely ("Use another account")', () => {
      it('ends the Firebase session and forgets the passkey of this browser', async () => {
        await loginAsCustomer();
        await enableOnThisDevice();
        await auth.logout();

        await auth.signOutCompletely();

        expect(firebase.signOut).toHaveBeenCalled();
        expect(auth.canUnlockWithPasskey()).toBe(false);
        expect(localStorage.getItem('smart-event.biometric-device')).toBeNull();
      });
    });
  });
  describe('camera face unlock (a convenience lock on this device)', () => {
    async function loginAsCustomer(): Promise<void> {
      users.list.mockReturnValue(of([makeUser()]));
      await auth.login('lina@example.com', 'secret123');
      await firebase.authListener?.(FIREBASE_USER);
    }

    async function enableFace(): Promise<void> {
      users.update.mockReturnValue(of(makeUser({ biometric: { passkeyEnabled: false, faceEnabled: true } })));
      await auth.enableFaceUnlock();
    }

    function readSavedDevice(): Record<string, unknown> | null {
      const text = localStorage.getItem('smart-event.biometric-device');
      return text ? JSON.parse(text) : null;
    }

    it('is supported when the engine has a camera', () => {
      expect(auth.faceSupported()).toBe(true);
    });

    describe('enableFaceUnlock', () => {
      it('saves the template through the face service, marks the user and remembers the device', async () => {
        await loginAsCustomer();

        await enableFace();

        expect(faceUnlock.enable).toHaveBeenCalledWith('uid-1', {});
        expect(users.update).toHaveBeenCalledWith('user-1', { biometric: { passkeyEnabled: false, faceEnabled: true } });
        expect(auth.canUnlockWithFace()).toBe(true);
        expect(auth.canUnlockWithPasskey()).toBe(false);
        expect(readSavedDevice()).toEqual({ uid: 'uid-1', credentialId: null, hasFace: true, isLocked: false });
      });

      it('writes nothing about the face to the database', async () => {
        await loginAsCustomer();

        await enableFace();

        expect(database.write).not.toHaveBeenCalled();
        expect(database.update).not.toHaveBeenCalled();
      });

      it('keeps the passkey when the face is added later', async () => {
        await loginAsCustomer();
        webAuthn.createPasskey.mockResolvedValue(PASSKEY_RESPONSE);
        users.update.mockReturnValue(of(makeUser()));
        await auth.enablePasskey();

        await enableFace();

        expect(readSavedDevice()).toEqual({ uid: 'uid-1', credentialId: 'credential-1', hasFace: true, isLocked: false });
        expect(auth.canUnlockWithPasskey()).toBe(true);
        expect(auth.canUnlockWithFace()).toBe(true);
      });

      it('refuses when nobody is logged in', async () => {
        await expect(auth.enableFaceUnlock()).rejects.toMatchObject({ code: 'face-not-set-up' });
        expect(faceUnlock.enable).not.toHaveBeenCalled();
      });

      it('shows the face service message and keeps nothing when the face is refused', async () => {
        await loginAsCustomer();
        faceUnlock.enable.mockRejectedValue(new AuthError('face-not-live'));

        await expect(auth.enableFaceUnlock()).rejects.toMatchObject({ code: 'face-not-live' });
        expect(auth.canUnlockWithFace()).toBe(false);
        expect(faceUnlock.remove).toHaveBeenCalledWith('uid-1');
      });

      it('deletes the template again when saving the user record fails', async () => {
        await loginAsCustomer();
        users.update.mockReturnValue(throwError(() => ({ status: 500 })));

        await expect(auth.enableFaceUnlock()).rejects.toBeTruthy();
        expect(faceUnlock.remove).toHaveBeenCalledWith('uid-1');
        expect(auth.canUnlockWithFace()).toBe(false);
      });
    });

    describe('lock and unlock', () => {
      it('logout keeps the Firebase session locked when only the face is enabled', async () => {
        await loginAsCustomer();
        await enableFace();

        await auth.logout();

        expect(firebase.signOut).not.toHaveBeenCalled();
        expect(auth.isAuthenticated()).toBe(false);
        expect(auth.canUnlockWithFace()).toBe(true);
        expect(auth.savedAccountEmail()).toBe('lina@example.com');
      });

      it('a face match unlocks the saved session', async () => {
        await loginAsCustomer();
        await enableFace();
        await auth.logout();

        const profile = await auth.unlockWithFace();

        expect(faceUnlock.unlock).toHaveBeenCalledWith('uid-1', {});
        expect(profile.uid).toBe('uid-1');
        expect(auth.isAuthenticated()).toBe(true);
        expect(readSavedDevice()?.['isLocked']).toBe(false);
      });

      it('stays locked when the face does not match', async () => {
        await loginAsCustomer();
        await enableFace();
        await auth.logout();
        faceUnlock.unlock.mockRejectedValue(new AuthError('face-too-many-tries'));

        await expect(auth.unlockWithFace()).rejects.toMatchObject({ code: 'face-too-many-tries' });
        expect(auth.isAuthenticated()).toBe(false);
      });

      it('never signs anybody in alone: without a saved Firebase session there is nothing to unlock', async () => {
        await expect(auth.unlockWithFace()).rejects.toMatchObject({ code: 'face-not-set-up' });
        expect(faceUnlock.unlock).not.toHaveBeenCalled();
        expect(firebase.signInWithPassword).not.toHaveBeenCalled();
      });

      it('does not unlock a suspended account', async () => {
        await loginAsCustomer();
        await enableFace();
        await auth.logout();
        users.list.mockReturnValue(of([makeUser({ status: 'suspended' })]));

        await expect(auth.unlockWithFace()).rejects.toMatchObject({ code: 'suspended' });
        expect(firebase.signOut).toHaveBeenCalled();
      });
    });

    describe('turning it off and forgetting it', () => {
      it('removeFaceUnlock deletes the template and the lock when the face was the only way', async () => {
        await loginAsCustomer();
        await enableFace();

        await auth.removeFaceUnlock();

        expect(faceUnlock.remove).toHaveBeenCalledWith('uid-1');
        expect(auth.canUnlockWithFace()).toBe(false);
        expect(readSavedDevice()).toBeNull();
        expect(firebase.signOut).not.toHaveBeenCalled(); // still logged in
      });

      it('removeFaceUnlock on a LOCKED device also ends the session, so a reload cannot let anybody in', async () => {
        await loginAsCustomer();
        await enableFace();
        await auth.logout();

        await auth.removeFaceUnlock();

        expect(firebase.signOut).toHaveBeenCalled();
        expect(readSavedDevice()).toBeNull();
      });

      it('removeFaceUnlock keeps the passkey when there is one', async () => {
        await loginAsCustomer();
        webAuthn.createPasskey.mockResolvedValue(PASSKEY_RESPONSE);
        users.update.mockReturnValue(of(makeUser()));
        await auth.enablePasskey();
        await enableFace();

        await auth.removeFaceUnlock();

        expect(auth.canUnlockWithFace()).toBe(false);
        expect(auth.canUnlockWithPasskey()).toBe(true);
        expect(readSavedDevice()).toEqual({ uid: 'uid-1', credentialId: 'credential-1', hasFace: false, isLocked: false });
      });

      it('signOutCompletely deletes the face template of this device', async () => {
        await loginAsCustomer();
        await enableFace();

        await auth.signOutCompletely();

        expect(faceUnlock.remove).toHaveBeenCalledWith('uid-1');
        expect(readSavedDevice()).toBeNull();
        expect(firebase.signOut).toHaveBeenCalled();
      });

      it('deletes the face template when the Firebase session of that account ends', async () => {
        await loginAsCustomer();
        await enableFace();
        faceUnlock.remove.mockClear();

        await firebase.authListener?.(null); // for example the session expired

        expect(faceUnlock.remove).toHaveBeenCalledWith('uid-1');
        expect(readSavedDevice()).toBeNull();
      });

      it('deletes the face template when somebody else logs in on this browser', async () => {
        await loginAsCustomer();
        await enableFace();
        faceUnlock.remove.mockClear();

        await firebase.authListener?.({ uid: 'uid-2', email: 'omar@example.com', displayName: 'Omar' });

        expect(faceUnlock.remove).toHaveBeenCalledWith('uid-1');
        expect(auth.canUnlockWithFace()).toBe(false);
      });
    });
  });
});
