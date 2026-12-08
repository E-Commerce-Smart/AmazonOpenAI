// OWNER: Eyad (eyad) — Firebase Auth (who you are) + the MockAPI `users` record (role, status, company).
// Everybody READS this service; nobody else writes auth logic. Names that other code relies on and must stay stable:
// profile(), role(), isAuthenticated(), isActive(), whenReady(), logout().
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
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
import { FirebaseAuthApi, type FirebaseUser } from './firebase-auth.api';

export type { CompanyDetails, RegisterInput, SelfServiceRole } from './account-records';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly firebaseAuth = inject(FirebaseAuthApi);
  private readonly users = inject(UsersRepository);
  private readonly companies = inject(CompaniesRepository);

  private readonly firebaseUser = signal<FirebaseUser | null>(null);
  private readonly currentProfile = signal<User | null>(null);
  private readonly isReady = signal(false);

  /** The MockAPI user (role, status, companyId...) or null when nobody is logged in. */
  readonly profile = this.currentProfile.asReadonly();
  readonly ready = this.isReady.asReadonly();
  readonly isAuthenticated = computed(() => this.firebaseUser() !== null && this.currentProfile() !== null);
  readonly role = computed(() => this.currentProfile()?.role ?? null);
  /** company / provider accounts are `pending` until an admin approves them. */
  readonly isActive = computed(() => this.currentProfile()?.status === 'active');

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
    if (!firebaseUser) {
      this.currentProfile.set(null);
      return;
    }
    if (this.isSignInRunning) return;
    try {
      this.currentProfile.set(await this.loadProfile(firebaseUser.uid));
    } catch {
      this.currentProfile.set(null); // MockAPI is down: treat as logged out instead of crashing the app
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
   * Creates the Firebase account, the MockAPI `users` record and (company / provider) a `companies` record with status 'pending'.
   * Customers end up logged in. Companies and providers end up logged out until an admin approves them.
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
          await this.firebaseAuth.signOut();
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
    this.currentProfile.set(profile);
    return profile;
  }

  private createCustomerProfile(firebaseUser: FirebaseUser): Promise<User> {
    const email = firebaseUser.email ?? '';
    const displayName = firebaseUser.displayName ?? email.split('@')[0];
    return firstValueFrom(this.users.create(buildCustomerFromLogin(firebaseUser.uid, email, displayName)));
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

  async logout(): Promise<void> {
    await this.firebaseAuth.signOut();
  }
}
