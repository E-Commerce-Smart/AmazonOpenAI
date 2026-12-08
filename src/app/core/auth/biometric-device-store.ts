// OWNER: Eyad (eyad) — remembers, on THIS browser only, which account has a fingerprint / Face ID passkey here.
// It holds no password and no token: just the user id, the passkey id and whether the app is currently locked.
import { Injectable } from '@angular/core';

const STORAGE_KEY = 'smart-event.biometric-device';

export interface BiometricDevice {
  uid: string;
  credentialId: string;
  /** True after "log out": the Firebase session is kept, but the app shows the person as logged out until the sensor unlocks it. */
  isLocked: boolean;
}

@Injectable({ providedIn: 'root' })
export class BiometricDeviceStore {
  read(): BiometricDevice | null {
    try {
      const text = localStorage.getItem(STORAGE_KEY);
      return text ? this.parse(text) : null;
    } catch {
      return null; // storage blocked (private mode): act as if nothing was saved
    }
  }

  save(device: BiometricDevice): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(device));
    } catch {
      // Not saved: the person simply has to enable fingerprint / Face ID again next time.
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to remove.
    }
  }

  /** The text in storage could have been edited by hand, so check its shape before trusting it. */
  private parse(text: string): BiometricDevice | null {
    try {
      const value: unknown = JSON.parse(text);
      if (typeof value !== 'object' || value === null) return null;
      const { uid, credentialId, isLocked } = value as Record<string, unknown>;
      if (typeof uid !== 'string' || typeof credentialId !== 'string' || typeof isLocked !== 'boolean') return null;
      return { uid, credentialId, isLocked };
    } catch {
      return null;
    }
  }
}
