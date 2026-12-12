// Feature-local component of "Login & register" (Eyad). A window that shows the LIVE camera while the face is scanned,
// then the result. The page decides what happens next (go in, or stay). It only calls AuthService.
//   mode 'unlock' -> AuthService.unlockWithFace()   (login page, up to MAX_FACE_TRIES pictures)
//   mode 'enable' -> AuthService.enableFaceUnlock() (after a normal login, one picture)
import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { toAuthError } from '@core/auth/auth-error';
import { MAX_FACE_TRIES } from '@core/auth/face-unlock.service';
import type { User } from '@data/models/user.model';

export type FaceScanMode = 'unlock' | 'enable';
type ScanState = 'scanning' | 'success' | 'failed';

/** Long enough to see the green result before the page moves on. */
export const SUCCESS_PAUSE_MS = 900;

@Component({
  selector: 'app-face-scan-dialog',
  template: `
    <div class="backdrop">
      <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="face-scan-title" tabindex="-1" (keydown.escape)="onCloseClick()">
        <h2 id="face-scan-title">{{ title() }}</h2>

        <div class="frame" [attr.data-state]="state()">
          <video #preview class="video" muted playsinline aria-hidden="true"></video>
          <span class="ring" aria-hidden="true"></span>
          @if (state() === 'success') {
            <span class="badge success" aria-hidden="true">&#10003;</span>
          }
          @if (state() === 'failed') {
            <span class="badge failed" aria-hidden="true">&#10005;</span>
          }
        </div>

        <p class="status" role="status">{{ statusText() }}</p>
        @if (state() === 'scanning' && mode() === 'unlock') {
          <p class="hint">Try {{ attempt() }} of {{ maxTries }}</p>
        }
        @if (state() === 'failed') {
          <p class="error" role="alert">{{ errorMessage() }}</p>
        }

        <div class="buttons">
          @if (state() === 'failed') {
            <button type="button" class="primary" (click)="onTryAgainClick()">Try again</button>
          }
          @if (state() !== 'success') {
            <button type="button" class="secondary" (click)="onCloseClick()">{{ closeLabel() }}</button>
          }
        </div>
      </section>
    </div>
  `,
  styles: `
    .backdrop { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: var(--space-3); background: rgb(0 0 0 / 0.6); animation: fade-in var(--speed) var(--ease) backwards; }
    .dialog { --v-cream: #faf5ee; --v-muted: #c9a7b7; --v-gold: #f4be82; inline-size: min(100%, 22rem); padding: var(--space-4); text-align: center; background: linear-gradient(162deg, #6f3d5b 0%, #60344e 55%, #34202f 100%); color: var(--v-cream, #faf5ee); border: 1px solid rgb(244 190 130 / 0.3); border-radius: var(--radius-xl); box-shadow: 0 40px 110px rgb(0 0 0 / 0.7), inset 0 1px 0 rgb(250 245 238 / 0.3); }
    h2 { margin: 0 0 var(--space-3); font-size: var(--fs-lg); }
    .frame { position: relative; inline-size: 15rem; max-inline-size: 100%; aspect-ratio: 1; margin: 0 auto var(--space-3); }
    /* Only the video is round and clipped, so the result badge can sit on the edge of the circle. */
    /* Mirrored on purpose, so the picture moves like a mirror does. */
    .video { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; transform: scaleX(-1); border-radius: 50%; background: #000; }
    .ring { position: absolute; inset: 0; border: 4px solid transparent; border-top-color: var(--v-gold, var(--c-gold)); border-radius: 50%; animation: spin 1.1s linear infinite; }
    .frame[data-state='success'] .ring { border-color: var(--c-success); animation: none; }
    .frame[data-state='failed'] .ring { border-color: var(--c-danger); animation: none; }
    .badge { position: absolute; inset-block-end: var(--space-2); inset-inline-end: var(--space-2); display: grid; place-items: center; inline-size: 3rem; block-size: 3rem; border-radius: 50%; color: #fff; font-size: var(--fs-xl); }
    .badge.success { background: var(--c-success); }
    .badge.failed { background: var(--c-danger); }
    .status { margin: 0; font-weight: 600; }
    .hint { margin: var(--space-1) 0 0; color: var(--v-muted, #c9a7b7); }
    .error { margin: var(--space-2) 0 0; color: var(--c-danger); }
    .buttons { display: grid; gap: var(--space-2); margin-block-start: var(--space-3); }
    button { font: inherit; font-weight: 700; cursor: pointer; border-radius: var(--radius); min-block-size: 48px; padding: var(--space-2) var(--space-3); }
    .primary { background: linear-gradient(135deg, #fadcb4 0%, #f4be82 55%, #e6a868 100%); color: var(--c-text); border: 0; }
    .secondary { background: rgb(36 27 36 / 0.25); color: var(--v-cream, #faf5ee); border: 1px solid rgb(244 190 130 / 0.3); }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes fade-in { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .ring { animation: none; border-color: var(--v-gold, var(--c-gold)); } }
  `,
})
export class FaceScanDialogComponent {
  private readonly auth = inject(AuthService);
  private readonly previewVideo = viewChild.required<ElementRef<HTMLVideoElement>>('preview');
  private abortController = new AbortController();

  readonly mode = input<FaceScanMode>('unlock');
  /** The scan worked. For 'unlock' it carries the unlocked user. */
  readonly succeeded = output<User | undefined>();
  /** The person closed the window (Cancel, Escape, or "Use password instead"). */
  readonly closed = output<void>();

  protected readonly maxTries = MAX_FACE_TRIES;
  protected readonly state = signal<ScanState>('scanning');
  protected readonly attempt = signal(1);
  protected readonly errorMessage = signal('');

  protected readonly title = computed(() => (this.mode() === 'unlock' ? 'Unlock with your face' : 'Set up face unlock'));
  protected readonly closeLabel = computed(() => {
    if (this.state() === 'scanning') return 'Cancel';
    return this.mode() === 'unlock' ? 'Use password instead' : 'Close';
  });
  protected readonly statusText = computed(() => {
    const isUnlock = this.mode() === 'unlock';
    if (this.state() === 'success') return isUnlock ? 'Face recognized. Welcome back!' : 'Face unlock is on for this device.';
    if (this.state() === 'failed') return isUnlock ? 'We could not verify it is you.' : 'We could not save your face.';
    return 'Look straight at the camera and keep still...';
  });

  constructor() {
    // The <video> element only exists after the first render, so the scan starts then.
    afterNextRender(() => void this.startScan());
    inject(DestroyRef).onDestroy(() => this.stopEverything());
  }

  protected onTryAgainClick(): void {
    void this.startScan();
  }

  protected onCloseClick(): void {
    this.stopEverything();
    this.closed.emit();
  }

  private async startScan(): Promise<void> {
    this.abortController = new AbortController();
    this.state.set('scanning');
    this.attempt.set(1);
    this.errorMessage.set('');
    try {
      const user = await this.runScan(this.abortController.signal);
      this.state.set('success');
      await new Promise((resolve) => setTimeout(resolve, SUCCESS_PAUSE_MS));
      this.succeeded.emit(user);
    } catch (error) {
      const authError = toAuthError(error);
      if (authError.code === 'cancelled') return; // the person closed the window: nothing to show
      this.state.set('failed');
      this.errorMessage.set(authError.message);
    }
  }

  private async runScan(signal: AbortSignal): Promise<User | undefined> {
    const preview = this.previewVideo().nativeElement;
    if (this.mode() === 'enable') {
      await this.auth.enableFaceUnlock({ preview, signal });
      return undefined;
    }
    return this.auth.unlockWithFace({ preview, signal, onTry: (attempt) => this.attempt.set(attempt) });
  }

  /** Stops the scan and turns the camera light off right away, not only after the current picture. */
  private stopEverything(): void {
    this.abortController.abort();
    const stream = this.previewVideo().nativeElement.srcObject;
    if (typeof MediaStream !== 'undefined' && stream instanceof MediaStream) {
      stream.getTracks().forEach((track) => track.stop());
    }
  }
}
