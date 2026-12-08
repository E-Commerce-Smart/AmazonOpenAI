// OWNER: Eyad (eyad) — Firebase Auth + MockAPI `users` profile. STARTING POINT: Eyad owns and extends this
// (Google sign-in, passkeys/WebAuthn, face login, password reset, profile sync, status checks).
import { Injectable, computed, inject, signal } from '@angular/core';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile, type User as FirebaseUser } from 'firebase/auth';
import { firstValueFrom } from 'rxjs';
import { environment } from '@env/environment';
import type { User } from '@data/models/user.model';
import { UsersRepository } from '@data/repositories/users.repository';

export interface RegisterInput { email: string; password: string; displayName: string; role: User['role']; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly users = inject(UsersRepository);
  private readonly auth = getAuth(getApps().length ? getApp() : initializeApp(environment.firebase));

  readonly firebaseUser = signal<FirebaseUser | null>(null);
  readonly profile = signal<User | null>(null);
  readonly ready = signal(false);
  readonly isAuthenticated = computed(() => !!this.firebaseUser());
  readonly role = computed(() => this.profile()?.role ?? null);
  /** company / provider accounts are `pending` until an admin approves them. */
  readonly isActive = computed(() => this.profile()?.status === 'active');

  private readonly readyPromise = new Promise<void>((resolve) => {
    onAuthStateChanged(this.auth, async (fbUser) => {
      this.firebaseUser.set(fbUser);
      this.profile.set(fbUser ? await this.loadProfile(fbUser.uid) : null);
      this.ready.set(true);
      resolve();
    });
  });
  whenReady(): Promise<void> { return this.readyPromise; }

  private async loadProfile(uid: string): Promise<User | null> {
    const rows = await firstValueFrom(this.users.list({ uid }));
    return rows.find((u) => u.uid === uid) ?? null;
  }

  async register(input: RegisterInput): Promise<User> {
    const cred = await createUserWithEmailAndPassword(this.auth, input.email, input.password);
    await updateProfile(cred.user, { displayName: input.displayName });
    const needsApproval = input.role === 'company' || input.role === 'provider';
    const profile = await firstValueFrom(this.users.create({
      uid: cred.user.uid, email: input.email, displayName: input.displayName, role: input.role,
      status: needsApproval ? 'pending' : 'active',
      preferences: { language: 'en', currency: 'JOD' }, biometric: { passkeyEnabled: false, faceEnabled: false },
    }));
    this.profile.set(profile);
    return profile;
  }
  async login(email: string, password: string): Promise<void> { await signInWithEmailAndPassword(this.auth, email, password); }
  async logout(): Promise<void> { await signOut(this.auth); }
}
