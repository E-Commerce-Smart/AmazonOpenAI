// OWNER: Eyad (eyad) — Firebase Auth (who you are) + the `users` record in Realtime Database (role, status, company).
// Everybody READS this service; nobody else writes auth logic. Names that other code relies on and must stay stable:
// profile(), role(), isAuthenticated(), isActive(), whenReady(), logout().
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RealtimeDbService, databasePaths, type PasskeyRecord } from '@core/firebase';
import type { User } from '@data/models/user.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import {
  blockedReasonFor,
  buildCustomerFromLogin,
  buildNewUser,
  buildPendingCompany,
  isSelfServiceRole,
  needsAdminApproval,
  type RegisterInput,
} from './account-records';
import { AuthError, toAuthError } from './auth-error';
import { BiometricDeviceStore, type BiometricDevice } from './biometric-device-store';
import { FirebaseAuthApi, type FirebaseUser } from './firebase-auth.api';
import type { FaceScanOptions } from './face-engine.api';
import { FaceUnlockService, type FaceUnlockOptions } from './face-unlock.service';
import { buildAuthenticationOptions, buildPasskeyRecord, buildRegistrationOptions, describeDevice } from './passkey-records';
import { WebAuthnApi } from './webauthn.api';

export type { CompanyDetails, RegisterInput, SelfServiceRole } from './account-records';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly firebaseAuth = inject(FirebaseAuthApi);
  private readonly users = inject(UsersRepository);
  private readonly companies = inject(CompaniesRepository);
  private readonly webAuthn = inject(WebAuthnApi);
  private readonly database = inject(RealtimeDbService);
  private readonly deviceStore = inject(BiometricDeviceStore);
  private readonly faceUnlock = inject(FaceUnlockService);

  private readonly firebaseUser = signal<FirebaseUser | null>(null);
  private readonly currentProfile = signal<User | null>(null);
  /**
   * A new company / provider account is still `pending`, so the app does not count it as logged in.
   * Until the sign-up screen calls finishSetup() we keep its Firebase session so the person can turn on the passkey and the face.
   */
  private readonly pendingSetupProfile = signal<User | null>(null);
  private readonly isReady = signal(false);
  /** The account that has a passkey and / or face unlock on THIS browser (null = none). */
  private readonly deviceRecord = signal<BiometricDevice | null>(this.deviceStore.read());

  /** The `users` record (role, status, companyId...) or null when nobody is logged in. */
  readonly profile = this.currentProfile.asReadonly();
  readonly ready = this.isReady.asReadonly();
  readonly isAuthenticated = computed(() => this.firebaseUser() !== null && this.currentProfile() !== null);
  readonly role = computed(() => this.currentProfile()?.role ?? null);
  /** company / provider accounts are `pending` until an admin approves them. */
  readonly isActive = computed(() => this.currentProfile()?.status === 'active');

  /** False when the browser cannot do fingerprint / Face ID (or the page is not https / localhost): hide the buttons then. */
  readonly passkeySupported = signal(this.webAuthn.isSupported()).asReadonly();
  /** False when the browser has no camera API: hide the face buttons then. */
  readonly faceSupported = signal(this.faceUnlock.isSupported()).asReadonly();
  /** True when the saved Firebase session of this browser can be unlocked with the passkey (shown on the login page). */
  readonly canUnlockWithPasskey = computed(() => this.passkeySupported() && this.savedDevice()?.credentialId != null);
  /** True when the saved Firebase session of this browser can be unlocked with the face. */
  readonly canUnlockWithFace = computed(() => this.faceSupported() && this.savedDevice()?.hasFace === true);
  /** The email of the account that the passkey or the face would unlock, or null. */
  readonly savedAccountEmail = computed(() => (this.savedDevice() ? (this.firebaseUser()?.email ?? null) : null));

  /** True when the passkey / face saved on this browser belongs to this email (the login page asks it before it opens the sensor). */
  isSavedAccount(email: string): boolean {
    const savedEmail = this.savedAccountEmail();
    return savedEmail !== null && savedEmail.toLowerCase() === email.trim().toLowerCase();
  }

  /** The account that may turn on the passkey / face now: the logged-in person, or a new company still waiting for approval. */
  private accountForSetup(): User | null {
    return this.currentProfile() ?? this.pendingSetupProfile();
  }

  /** Saves the changed profile in the place it came from. */
  private keepProfile(profile: User): void {
    if (this.currentProfile()) this.currentProfile.set(profile);
    else this.pendingSetupProfile.set(profile);
  }

  /** The device record, but only while the saved Firebase session belongs to the same account. */
  private readonly savedDevice = computed(() => {
    const device = this.deviceRecord();
    return device !== null && device.uid === this.firebaseUser()?.uid ? device : null;
  });

  /**
   * While register / login is running it loads the profile itself.
   * The Firebase listener must not do it at the same time, or the two could overwrite each other.
   */
  private isSignInRunning = false;

  private readonly readyPromise = new Promise<void>((resolve) => {
    this.firebaseAuth.onChange(async (firebaseUser) => {
      await this.handleFirebaseChange(firebaseUser);
      this.isReady.set(true);
      resolve();
    });
  });

  /** Resolves when Firebase told us if somebody is logged in (guards wait for this). */
  whenReady(): Promise<void> {
    return this.readyPromise;
  }

  private async handleFirebaseChange(firebaseUser: FirebaseUser | null): Promise<void> {
    this.firebaseUser.set(firebaseUser);
    this.forgetDeviceOfOtherAccount(firebaseUser?.uid ?? null);
    if (!firebaseUser) {
      this.currentProfile.set(null);
      return;
    }
    if (this.isSignInRunning) return;
    if (this.isLockedOnThisDevice(firebaseUser.uid)) {
      this.currentProfile.set(null); // logged out for the app, until the sensor unlocks the saved session
      return;
    }
    try {
      this.currentProfile.set(await this.loadProfile(firebaseUser.uid));
    } catch {
      this.currentProfile.set(null); // the database is down: treat as logged out instead of crashing the app
    }
  }

  private async loadProfile(uid: string): Promise<User | null> {
    const rows = await firstValueFrom(this.users.list({ uid }));
    return rows.find((user) => user.uid === uid) ?? null;
  }

  private async runSignIn<T>(work: () => Promise<T>): Promise<T> {
    this.isSignInRunning = true;
    try {
      return await work();
    } catch (error) {
      throw toAuthError(error);
    } finally {
      this.isSignInRunning = false;
    }
  }

  // ---------------------------------------------------------------- register

  /**
   * Creates the Firebase account, the `users` record and (company / provider) a `companies` record with status 'pending'.
   * Customers end up logged in. Companies and providers are NOT logged in for the app (an admin has to approve them first),
   * but their Firebase session stays open until finishSetup(), so they can enable the passkey and the face right after sign-up.
   */
  async register(input: RegisterInput): Promise<User> {
    if (!isSelfServiceRole(input.role)) throw new Error('This role cannot be chosen at sign-up.'); // e.g. 'admin'
    if (needsAdminApproval(input.role) && !input.company) throw new Error('Company details are required for this role.');

    return this.runSignIn(async () => {
      const firebaseUser = await this.firebaseAuth.createAccount(input.email, input.password);
      try {
        await this.firebaseAuth.setDisplayName(firebaseUser, input.displayName);
        const profile = await this.saveNewAccount(firebaseUser.uid, input);
        if (needsAdminApproval(input.role)) {
          this.pendingSetupProfile.set(profile);
          return profile;
        }
        this.currentProfile.set(profile);
        return profile;
      } catch (error) {
        // Remove the half-made Firebase account so the person can simply try again with the same email.
        await this.firebaseAuth.deleteAccount(firebaseUser).catch(() => undefined);
        throw error;
      }
    });
  }

  /** Saves the user (and the pending company). If something fails halfway, removes what was already saved. */
  private async saveNewAccount(uid: string, input: RegisterInput): Promise<User> {
    const user = await firstValueFrom(this.users.create(buildNewUser(uid, input)));
    if (!input.company) return user;

    let companyId: string | null = null;
    try {
      const company = await firstValueFrom(this.companies.create(buildPendingCompany(user.id, input, input.company)));
      companyId = company.id;
      return await firstValueFrom(this.users.update(user.id, { companyId: company.id }));
    } catch (error) {
      await firstValueFrom(this.users.delete(user.id)).catch(() => undefined);
      if (companyId) await firstValueFrom(this.companies.delete(companyId)).catch(() => undefined);
      throw error;
    }
  }

  // ------------------------------------------------------------------- login

  async login(email: string, password: string): Promise<User> {
    return this.runSignIn(async () => {
      const firebaseUser = await this.firebaseAuth.signInWithPassword(email, password);
      return this.finishSignIn(firebaseUser);
    });
  }

  async loginWithGoogle(): Promise<User> {
    return this.runSignIn(async () => {
      const firebaseUser = await this.firebaseAuth.signInWithGoogle();
      return this.finishSignIn(firebaseUser);
    });
  }

  /** Loads (or, on the very first login, creates) the profile and refuses accounts that may not enter yet. */
  private async finishSignIn(firebaseUser: FirebaseUser): Promise<User> {
    const profile = (await this.loadProfile(firebaseUser.uid)) ?? (await this.createCustomerProfile(firebaseUser));
    const blockedReason = blockedReasonFor(profile.status);
    if (blockedReason) {
      await this.firebaseAuth.signOut();
      throw new AuthError(blockedReason);
    }
    this.unlockThisDevice(firebaseUser.uid);
    this.currentProfile.set(profile);
    return profile;
  }

  private createCustomerProfile(firebaseUser: FirebaseUser): Promise<User> {
    const email = firebaseUser.email ?? '';
    const displayName = firebaseUser.displayName ?? email.split('@')[0];
    return firstValueFrom(this.users.create(buildCustomerFromLogin(firebaseUser.uid, email, displayName)));
  }

  /**
   * The sign-up is over (the person enabled what they wanted, or skipped it).
   * A pending company / provider is logged out now. Its passkey / face stay on this device and work once an admin approved it.
   */
  async finishSetup(): Promise<void> {
    if (this.pendingSetupProfile() === null) return;
    this.pendingSetupProfile.set(null);
    await this.logout();
  }

  // ------------------------------------------------------- password and logout

  /** Sends the reset email. If the email is unknown we say nothing, so nobody can find out who has an account. */
  async resetPassword(email: string): Promise<void> {
    try {
      await this.firebaseAuth.sendPasswordReset(email);
    } catch (error) {
      const authError = toAuthError(error);
      if (authError.code !== 'wrong-credentials') throw authError;
    }
  }

  /**
   * Logs the person out of the app. If fingerprint / Face ID is enabled for this account on this browser, the Firebase session is
   * kept (locked) so the sensor can unlock it later. Use signOutCompletely() to really end the session.
   */
  async logout(): Promise<void> {
    const device = this.deviceRecord();
    if (!device || device.uid !== this.firebaseUser()?.uid) {
      await this.firebaseAuth.signOut();
      return;
    }
    this.saveDevice({ ...device, isLocked: true });
    this.currentProfile.set(null);
  }

  /** Ends the Firebase session and forgets the passkey and the face template of this browser ("Use another account"). */
  async signOutCompletely(): Promise<void> {
    this.forgetDevice();
    await this.firebaseAuth.signOut();
  }

  // ------------------------------------------------- fingerprint / Face ID

  /**
   * Mode A (no server): the device checks the finger / face and we save the passkey in Realtime Database (passkeys/<uid>/<id>).
   * Later the same sensor unlocks the saved Firebase session. Must be called while logged in (or right after a company sign-up, before finishSetup()).
   */
  async enablePasskey(): Promise<void> {
    const firebaseUser = this.firebaseUser();
    const profile = this.accountForSetup();
    if (!firebaseUser || !profile) throw new AuthError('passkey-not-set-up');
    if (!this.passkeySupported()) throw new AuthError('passkey-unavailable');

    try {
      const knownPasskeys = await this.database.read<Record<string, PasskeyRecord>>(databasePaths.passkeys(firebaseUser.uid));
      const options = buildRegistrationOptions({
        relyingPartyId: this.webAuthn.relyingPartyId(),
        uid: firebaseUser.uid,
        email: profile.email,
        displayName: profile.displayName,
        knownCredentialIds: Object.keys(knownPasskeys ?? {}),
      });
      const response = await this.webAuthn.createPasskey(options);
      const record = buildPasskeyRecord(response, describeDevice(navigator.userAgent), new Date().toISOString());

      await this.database.write(databasePaths.passkey(firebaseUser.uid, record.credentialId), record);
      const updatedProfile = await firstValueFrom(this.users.update(profile.id, { biometric: { ...profile.biometric, passkeyEnabled: true } }));
      this.keepProfile(updatedProfile);
      // A company that still waits for approval stays locked: the app must not treat it as logged in.
      this.saveDevice({ uid: firebaseUser.uid, credentialId: record.credentialId, hasFace: this.savedDevice()?.hasFace ?? false, isLocked: this.pendingSetupProfile() !== null });
    } catch (error) {
      throw toAuthError(error);
    }
  }

  /** The sensor unlocks the Firebase session that this browser kept. It cannot log in somebody who never logged in here. */
  async loginWithPasskey(): Promise<User> {
    return this.runSignIn(async () => {
      if (!this.passkeySupported()) throw new AuthError('passkey-unavailable');
      const device = this.savedDevice();
      const firebaseUser = this.firebaseUser();
      if (!device || device.credentialId === null || !firebaseUser) throw new AuthError('passkey-not-set-up');

      const passkeyPath = databasePaths.passkey(device.uid, device.credentialId);
      const savedPasskey = await this.database.read<PasskeyRecord>(passkeyPath);
      if (!savedPasskey) throw new AuthError('passkey-not-set-up'); // it was removed from the database: no longer valid

      await this.webAuthn.verifyPasskey(buildAuthenticationOptions(this.webAuthn.relyingPartyId(), [device.credentialId]));
      await this.database.update(passkeyPath, { lastUsedAt: new Date().toISOString() });
      return this.finishSignIn(firebaseUser);
    });
  }

  // ------------------------------------------------------- face unlock

  /**
   * Camera face unlock: a convenience lock for the session already saved on this device (passkeys are the secure option).
   * Must be called while logged in (or right after a company sign-up, before finishSetup()). The template stays on this device; only the yes/no is written to the user record.
   */
  async enableFaceUnlock(options: FaceScanOptions = {}): Promise<void> {
    const firebaseUser = this.firebaseUser();
    const profile = this.accountForSetup();
    if (!firebaseUser || !profile) throw new AuthError('face-not-set-up');
    if (!this.faceSupported()) throw new AuthError('face-unavailable');

    const hadFaceBefore = this.savedDevice()?.hasFace === true;
    try {
      await this.faceUnlock.enable(firebaseUser.uid, options);
      const updatedProfile = await firstValueFrom(this.users.update(profile.id, { biometric: { ...profile.biometric, faceEnabled: true } }));
      this.keepProfile(updatedProfile);
      this.saveDevice({ uid: firebaseUser.uid, credentialId: this.savedDevice()?.credentialId ?? null, hasFace: true, isLocked: this.pendingSetupProfile() !== null });
    } catch (error) {
      if (!hadFaceBefore) this.faceUnlock.remove(firebaseUser.uid); // do not keep a template when the rest did not work
      throw toAuthError(error);
    }
  }

  /** The camera checks the face; a match unlocks the Firebase session that this browser kept. */
  async unlockWithFace(options: FaceUnlockOptions = {}): Promise<User> {
    return this.runSignIn(async () => {
      if (!this.faceSupported()) throw new AuthError('face-unavailable');
      const device = this.savedDevice();
      const firebaseUser = this.firebaseUser();
      if (!device || !device.hasFace || !firebaseUser) throw new AuthError('face-not-set-up');

      await this.faceUnlock.unlock(device.uid, options);
      return this.finishSignIn(firebaseUser);
    });
  }

  /** "Turn off face unlock": deletes the template from this device. Works while the app is locked too. */
  async removeFaceUnlock(): Promise<void> {
    const device = this.savedDevice();
    if (!device) return;
    this.faceUnlock.remove(device.uid);
    await this.markFaceDisabled(device.uid);

    if (device.credentialId !== null) {
      this.saveDevice({ ...device, hasFace: false });
      return;
    }
    // Nothing is left to unlock a locked session with, so end it. Otherwise the next page reload would let anybody in.
    this.forgetDevice();
    if (device.isLocked) await this.firebaseAuth.signOut();
  }

  /** Only a yes/no for the screens. If it cannot be saved, the template is gone anyway, which is what matters. */
  private async markFaceDisabled(uid: string): Promise<void> {
    try {
      const profile = this.currentProfile() ?? (await this.loadProfile(uid));
      if (!profile) return;
      const updatedProfile = await firstValueFrom(this.users.update(profile.id, { biometric: { ...profile.biometric, faceEnabled: false } }));
      if (this.currentProfile()) this.currentProfile.set(updatedProfile);
    } catch {
      // Ignored on purpose, see above.
    }
  }

  /** Forgets the passkey marker and the face template of this browser. */
  private forgetDevice(): void {
    const device = this.deviceRecord();
    if (device) this.faceUnlock.remove(device.uid);
    this.deviceStore.clear();
    this.deviceRecord.set(null);
  }

  /** When a different account (or nobody) is signed in, the saved passkey and face of the old account are useless: delete them. */
  private forgetDeviceOfOtherAccount(currentUid: string | null): void {
    const device = this.deviceRecord();
    if (device && device.uid !== currentUid) this.forgetDevice();
  }

  private isLockedOnThisDevice(uid: string): boolean {
    const device = this.deviceRecord();
    return device !== null && device.uid === uid && device.isLocked;
  }

  private unlockThisDevice(uid: string): void {
    const device = this.deviceRecord();
    if (device && device.uid === uid && device.isLocked) this.saveDevice({ ...device, isLocked: false });
  }

  private saveDevice(device: BiometricDevice): void {
    this.deviceStore.save(device);
    this.deviceRecord.set(device);
  }
}
