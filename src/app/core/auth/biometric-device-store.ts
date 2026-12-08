// OWNER: Eyad (eyad) — remembers, on THIS browser only, which account has fingerprint / Face ID or face unlock here.
// It holds no password, no token and no face data: just the user id, the passkey id, a face yes/no and whether the app is locked.
import { Injectable } from '@angular/core';

const STORAGE_KEY = 'smart-event.biometric-device';

export interface BiometricDevice {
  uid: string;
  /** The passkey id, or null when only face unlock is enabled on this browser. */
  credentialId: string | null;
  /** True when a face template of this account is saved on this browser (the template itself is in FaceTemplateStore). */
  hasFace: boolean;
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
      const { uid, credentialId, hasFace, isLocked } = value as Record<string, unknown>;
      if (typeof uid !== 'string' || typeof isLocked !== 'boolean') return null;
      if (credentialId !== null && typeof credentialId !== 'string') return null;
      // Older saved records have no hasFace yet: that means "no face".
      return { uid, credentialId, hasFace: hasFace === true, isLocked };
    } catch {
      return null;
    }
  }
}
