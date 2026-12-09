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
    <p role="status">Choose a faster way to log in on this device. Both are optional: your email and password always work.</p>

    @if (errorMessage()) {
      <p class="error" role="alert">{{ errorMessage() }}</p>
    }

    @if (canOfferPasskey()) {
      <section class="offer">
        <p>Use your fingerprint or Face ID instead of typing your password.</p>
        <button type="button" class="primary" [disabled]="isBusy()" (click)="onEnablePasskeyClick()">
          {{ isBusy() ? 'Please wait...' : 'Enable fingerprint / Face ID' }}
        </button>
      </section>
    }

    @if (canOfferFace()) {
      <section class="offer">
        <p class="consent">{{ consentText }}</p>
        <button type="button" class="primary" [disabled]="isBusy() || isFaceScanOpen()" (click)="onEnableFaceClick()">Enable face unlock</button>
      </section>
    }

    <button type="button" class="link" [disabled]="isBusy()" (click)="finished.emit()">Not now</button>

    @if (isFaceScanOpen()) {
      <app-face-scan-dialog mode="enable" (succeeded)="onFaceEnabled()" (closed)="isFaceScanOpen.set(false)" />
    }
  `,
  styles: `
    .offer { margin-block-end: var(--space-3); }
    .consent { color: var(--c-muted); font-size: 0.9em; }
    button { font: inherit; cursor: pointer; border-radius: var(--radius); padding: var(--space-2) var(--space-3); }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    .primary { inline-size: 100%; background: var(--c-accent); color: #fff; border: 0; }
    .link { background: none; border: 0; color: var(--c-accent); padding: var(--space-2) 0; }
    .error { color: var(--c-danger); }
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
