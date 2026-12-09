// OWNER: Eyad (eyad) — the ONLY place in core/auth that calls the Firebase Authentication functions.
// AuthService uses this class, so tests can give AuthService a fake one (no network, no module mocking).
import { Injectable, inject } from '@angular/core';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { FirebaseService } from '@core/firebase';

export type { FirebaseUser };

@Injectable({ providedIn: 'root' })
export class FirebaseAuthApi {
  private readonly auth = inject(FirebaseService).auth;

  /** Calls the listener now and every time somebody logs in or out. */
  onChange(listener: (user: FirebaseUser | null) => void | Promise<void>): void {
    onAuthStateChanged(this.auth, listener);
  }

  async createAccount(email: string, password: string): Promise<FirebaseUser> {
    const credential = await createUserWithEmailAndPassword(this.auth, email, password);
    return credential.user;
  }

  async signInWithPassword(email: string, password: string): Promise<FirebaseUser> {
    const credential = await signInWithEmailAndPassword(this.auth, email, password);
    return credential.user;
  }

  async signInWithGoogle(): Promise<FirebaseUser> {
    const credential = await signInWithPopup(this.auth, new GoogleAuthProvider());
    return credential.user;
  }

  setDisplayName(user: FirebaseUser, displayName: string): Promise<void> {
    return updateProfile(user, { displayName });
  }

  deleteAccount(user: FirebaseUser): Promise<void> {
    return deleteUser(user);
  }

  sendPasswordReset(email: string): Promise<void> {
    return sendPasswordResetEmail(this.auth, email);
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
  }
}
