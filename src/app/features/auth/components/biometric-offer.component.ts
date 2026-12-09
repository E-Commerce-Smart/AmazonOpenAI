// Feature-local component of "Login & register" (Eyad). Shown right after a normal login or sign-up:
// offers to enable fingerprint / Face ID (passkey) and camera face unlock on this device.
// It only calls AuthService; it never touches the camera, a template or a key itself.
import { Component, computed, inject, output, signal } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { toAuthError } from '@core/auth/auth-error';
import { FaceScanDialogComponent } from './face-scan-dialog.component';

type BiometricKind = 'passkey' | 'face';

const FACE_CONSENT_TEXT =
  'Face unlock uses your camera. A set of numbers that describes your face is kept only on this device: ' +
  'never in our database and never sent anywhere. It only unlocks a session you already logged in to. ' +
  'Face unlock is a convenience on this device; fingerprint / Face ID (passkeys) is the secure option.';

@Component({
  selector: 'app-biometric-offer',
  imports: [FaceScanDialogComponent],
  template: `
    <p role="status" class="welcome">Welcome! You can unlock this account faster on this device.</p>

    @if (errorMessage()) {
      <p class="error" role="alert">{{ errorMessage() }}</p>
    }

    @if (canOfferPasskey()) {
      <section class="offer">
        <span class="offer-icon" aria-hidden="true">
          <svg class="icon" viewBox="0 0 24 24"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" /><path d="M14 13.12c0 2.38 0 6.38-1 8.88" /><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" /><path d="M2 12a10 10 0 0 1 18-6" /><path d="M2 16h.01" /><path d="M21.8 16c.2-2 .131-5.354 0-6" /><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" /><path d="M8.65 22c.21-.66.45-1.32.57-2" /><path d="M9 6.8a6 6 0 0 1 9 5.2v2" /></svg>
        </span>
        <p>Use your fingerprint or Face ID instead of typing your password.</p>
        <button type="button" class="primary" [disabled]="isBusy()" (click)="onEnablePasskeyClick()">
          {{ isBusy() ? 'Please wait...' : 'Enable fingerprint / Face ID' }}
        </button>
      </section>
    }

    @if (canOfferFace()) {
      <section class="offer">
        <span class="offer-icon" aria-hidden="true">
          <svg class="icon" viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><path d="M9 9h.01" /><path d="M15 9h.01" /></svg>
        </span>
        <p class="consent">{{ consentText }}</p>
        <button type="button" class="primary" [disabled]="isBusy() || isFaceScanOpen()" (click)="onEnableFaceClick()">Enable face unlock</button>
      </section>
    }

    <button type="button" class="link" [disabled]="isBusy()" (click)="finished.emit()">Not now</button>

    @if (isFaceScanOpen()) {
      <app-face-scan-dialog mode="enable" (succeeded)="onFaceEnabled()" (closed)="isFaceScanOpen.set(false)" />
    }
  `,
  styleUrl: '../auth-shared.scss',
  styles: `
    .welcome { margin: 0 0 var(--space-3); text-align: center; color: var(--c-muted); }
    .offer { display: grid; justify-items: center; gap: var(--space-2); margin-block-end: var(--space-3); padding: var(--space-3); text-align: center; background: var(--c-bg); border: 1px solid var(--c-border); border-radius: 0.9rem; }
    .offer p { margin: 0; }
    .offer-icon { display: grid; place-items: center; inline-size: 3rem; block-size: 3rem; border-radius: 0.9rem; color: var(--c-accent); background: var(--c-accent-soft); }
    .consent { color: var(--c-muted); font-size: 0.9em; line-height: 1.5; }
  `,
})
export class BiometricOfferComponent {
  private readonly auth = inject(AuthService);

  /** Tells the page that it can go on (the person chose, or there is nothing left to offer). */
  readonly finished = output<void>();

  protected readonly consentText = FACE_CONSENT_TEXT;
  protected readonly isBusy = signal(false);
  protected readonly isFaceScanOpen = signal(false);
  protected readonly errorMessage = signal('');
  /** What the person enabled just now, so we stop offering it (AuthService updates its own signals too). */
  private readonly enabledNow = signal<BiometricKind[]>([]);

  protected readonly canOfferPasskey = computed(
    () => this.auth.passkeySupported() && !this.auth.canUnlockWithPasskey() && !this.enabledNow().includes('passkey'),
  );
  protected readonly canOfferFace = computed(
    () => this.auth.faceSupported() && !this.auth.canUnlockWithFace() && !this.enabledNow().includes('face'),
  );

  protected async onEnablePasskeyClick(): Promise<void> {
    this.errorMessage.set('');
    this.isBusy.set(true);
    try {
      await this.auth.enablePasskey();
      this.markEnabled('passkey');
    } catch (error) {
      const authError = toAuthError(error);
      if (authError.code !== 'cancelled') this.errorMessage.set(authError.message); // closing the passkey prompt is not an error
    } finally {
      this.isBusy.set(false);
    }
  }

  protected onEnableFaceClick(): void {
    this.errorMessage.set('');
    this.isFaceScanOpen.set(true); // the window scans the face and shows the camera
  }

  protected onFaceEnabled(): void {
    this.isFaceScanOpen.set(false);
    this.markEnabled('face');
  }

  private markEnabled(kind: BiometricKind): void {
    this.enabledNow.update((list) => [...list, kind]);
    if (!this.canOfferPasskey() && !this.canOfferFace()) this.finished.emit(); // nothing left to offer
  }
}
