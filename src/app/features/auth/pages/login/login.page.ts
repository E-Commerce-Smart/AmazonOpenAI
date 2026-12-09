// Page #36   |   Owner: Eyad   |   URL: /auth/login
// Email + password, Google, fingerprint / Face ID (passkey) and camera face unlock (convenience only).
// Biometric buttons are hidden when the browser cannot do them.
// The page only calls AuthService: it never stores a password or a token.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { toAuthError } from '@core/auth/auth-error';
import type { User } from '@data/models/user.model';
import { FormFieldComponent } from '@shared/ui';
import { BiometricOfferComponent } from '../../components/biometric-offer.component';
import { FaceScanDialogComponent } from '../../components/face-scan-dialog.component';
import { roleHomeUrl, safeReturnUrl } from '../../services/auth-redirect';
import { MIN_PASSWORD_LENGTH } from '../../services/password-strength';

const PENDING_APPROVAL_REASON = 'pending-approval';
const PENDING_APPROVAL_NOTICE = 'An admin has to approve your company first. We will let you in as soon as it is approved.';
const RESET_EMAIL_SENT_NOTICE = 'If an account exists for this email, we sent a link to reset the password.';
const TYPE_EMAIL_FIRST_MESSAGE = 'Type your email above first, then press "Forgot password?".';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent, BiometricOfferComponent, FaceScanDialogComponent],
  template: `
    <div class="auth-page">
      <section class="auth-card">
        <header class="auth-header">
          <span class="auth-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24"><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
          </span>
          <h1>Log in</h1>
          <p class="auth-sub">Welcome back to Smart Event Platform</p>
        </header>

        @if (pendingTargetUrl()) {
          <app-biometric-offer (finished)="onOfferFinished()" />
        } @else {
          @if (noticeMessage()) {
            <p class="notice" role="status">{{ noticeMessage() }}</p>
          }
          @if (errorMessage()) {
            <p class="error" role="alert">{{ errorMessage() }}</p>
          }

          @if (passkeySupported() || canUnlockWithFace()) {
            <div class="quick-row">
              @if (passkeySupported()) {
                <button type="button" class="quick" [disabled]="isBusy()" (click)="onPasskeyClick()">
                  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" /><path d="M14 13.12c0 2.38 0 6.38-1 8.88" /><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" /><path d="M2 12a10 10 0 0 1 18-6" /><path d="M2 16h.01" /><path d="M21.8 16c.2-2 .131-5.354 0-6" /><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" /><path d="M8.65 22c.21-.66.45-1.32.57-2" /><path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
                  </svg>
                  <span>{{ canUnlockWithPasskey() ? 'Unlock with fingerprint / Face ID' : 'Use fingerprint / Face ID' }}</span>
                </button>
              }
              @if (canUnlockWithFace()) {
                <button type="button" class="quick" [disabled]="isBusy()" (click)="onFaceClick()">
                  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><path d="M9 9h.01" /><path d="M15 9h.01" />
                  </svg>
                  <span>Unlock with face</span>
                </button>
              }
            </div>
          }

          @if (savedAccountEmail()) {
            <div class="saved-account">
              <span class="avatar" aria-hidden="true">{{ savedAccountInitial() }}</span>
              <div class="saved-text">
                <span class="saved-label">Saved account</span>
                <strong class="saved-email">{{ savedAccountEmail() }}</strong>
              </div>
            </div>
            <p class="saved-actions">
              <button type="button" class="link" [disabled]="isBusy()" (click)="onUseAnotherAccountClick()">Use another account</button>
              @if (canUnlockWithFace()) {
                <button type="button" class="link" [disabled]="isBusy()" (click)="onRemoveFaceClick()">Turn off face unlock</button>
              }
            </p>
          }
          @if (passkeySupported() || canUnlockWithFace()) {
            <p class="divider">or log in with your email</p>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
            <app-form-field label="Email" [control]="form.controls.email" [required]="true">
              <input type="email" autocomplete="email" placeholder="you@example.com" [formControl]="form.controls.email" />
            </app-form-field>

            <app-form-field label="Password" [control]="form.controls.password" [required]="true">
              <input type="password" autocomplete="current-password" placeholder="Your password" [formControl]="form.controls.password" />
            </app-form-field>

            <div class="forgot">
              <button type="button" class="link" [disabled]="isBusy()" (click)="onForgotPasswordClick()">Forgot password?</button>
            </div>

            <button type="submit" class="primary" [disabled]="isBusy()">
              {{ isBusy() ? 'Please wait...' : 'Log in' }}
            </button>
          </form>

          <p class="divider">or</p>

          <button type="button" class="secondary" [disabled]="isBusy()" (click)="onGoogleClick()">
            <svg class="icon small google" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" stroke="none" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
              <path fill="#34A853" stroke="none" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
              <path fill="#FBBC05" stroke="none" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
              <path fill="#EA4335" stroke="none" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
            </svg>
            Continue with Google
          </button>

          <p class="switch">New here? <a routerLink="/auth/register">Create an account</a></p>
        }

        @if (isFaceScanOpen()) {
          <app-face-scan-dialog mode="unlock" (succeeded)="onFaceUnlocked($event)" (closed)="isFaceScanOpen.set(false)" />
        }
      </section>
    </div>
  `,
  styleUrl: '../../auth-shared.scss',
  styles: `
    .saved-account { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) var(--space-3); margin-block-end: var(--space-1); background: var(--c-bg); border: 1px solid var(--c-border); border-radius: 0.75rem; }
    .avatar { display: grid; place-items: center; inline-size: 2.4rem; block-size: 2.4rem; flex: none; border-radius: 50%; color: var(--c-on-accent); font-weight: 700; text-transform: uppercase; background: linear-gradient(135deg, var(--c-accent), color-mix(in srgb, var(--c-accent) 55%, #9b6bff)); }
    .saved-text { display: grid; min-inline-size: 0; }
    .saved-label { color: var(--c-muted); font-size: 0.8rem; }
    .saved-email { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .saved-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-1) var(--space-3); margin: 0; }
    .forgot { display: flex; justify-content: flex-end; margin: calc(var(--space-2) * -1) 0 var(--space-3); }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly passkeySupported = this.auth.passkeySupported;
  protected readonly canUnlockWithPasskey = this.auth.canUnlockWithPasskey;
  protected readonly canUnlockWithFace = this.auth.canUnlockWithFace;
  protected readonly savedAccountEmail = this.auth.savedAccountEmail;
  /** The first letter of the saved email, shown in the round avatar. */
  protected readonly savedAccountInitial = computed(() => (this.savedAccountEmail() ?? '').charAt(0));

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)] }),
  });

  protected readonly isBusy = signal(false);
  /** True while the face scan window is open. */
  protected readonly isFaceScanOpen = signal(false);
  /** Set after a password / Google login on a device that can do fingerprint / Face ID: we offer to enable it, then go here. */
  protected readonly pendingTargetUrl = signal<string | null>(null);
  protected readonly errorMessage = signal('');
  /** Good news or hints (for example "waiting for approval"), shown in green. */
  protected readonly noticeMessage = signal(this.readNoticeFromUrl());

  protected async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched(); // shows every field error, sends nothing
      return;
    }
    const { email, password } = this.form.getRawValue();
    await this.signIn(() => this.auth.login(email, password), { offerBiometrics: true });
  }

  protected async onGoogleClick(): Promise<void> {
    await this.signIn(() => this.auth.loginWithGoogle(), { offerBiometrics: true });
  }

  protected async onPasskeyClick(): Promise<void> {
    await this.signIn(() => this.auth.loginWithPasskey());
  }

  protected async onOfferFinished(): Promise<void> {
    await this.goToPendingTarget();
  }

  protected onFaceClick(): void {
    this.errorMessage.set('');
    this.noticeMessage.set('');
    this.isFaceScanOpen.set(true); // the window scans the face and shows the camera
  }

  /** The face matched: the window already unlocked the saved session, so we only move on. */
  protected async onFaceUnlocked(profile: User | undefined): Promise<void> {
    this.isFaceScanOpen.set(false);
    await this.router.navigateByUrl(profile ? this.pickTargetUrl(profile) : '/');
  }

  protected async onRemoveFaceClick(): Promise<void> {
    await this.auth.removeFaceUnlock();
  }

  protected async onUseAnotherAccountClick(): Promise<void> {
    await this.auth.signOutCompletely();
  }

  protected async onForgotPasswordClick(): Promise<void> {
    const emailControl = this.form.controls.email;
    if (emailControl.invalid) {
      emailControl.markAsTouched();
      this.errorMessage.set(TYPE_EMAIL_FIRST_MESSAGE);
      return;
    }
    this.startRequest();
    try {
      await this.auth.resetPassword(emailControl.value);
      this.noticeMessage.set(RESET_EMAIL_SENT_NOTICE);
    } catch (error) {
      this.errorMessage.set(toAuthError(error).message);
    } finally {
      this.isBusy.set(false);
    }
  }

  /** Runs one login request, then sends the person to their returnUrl or to the home page of their role. */
  private async signIn(login: () => Promise<User>, options: { offerBiometrics?: boolean } = {}): Promise<void> {
    this.startRequest();
    try {
      const profile = await login();
      const targetUrl = this.pickTargetUrl(profile);
      if (options.offerBiometrics && this.shouldOfferBiometrics()) {
        this.pendingTargetUrl.set(targetUrl); // the person is logged in already: ask about the sensor before they leave
        return;
      }
      await this.router.navigateByUrl(targetUrl);
    } catch (error) {
      this.showError(error);
    } finally {
      this.isBusy.set(false);
    }
  }

  /** Only offer what this browser can do and what is not enabled for this account here yet. */
  private shouldOfferBiometrics(): boolean {
    const canOfferPasskey = this.auth.passkeySupported() && !this.auth.canUnlockWithPasskey();
    const canOfferFace = this.auth.faceSupported() && !this.auth.canUnlockWithFace();
    return canOfferPasskey || canOfferFace;
  }

  private async goToPendingTarget(): Promise<void> {
    const targetUrl = this.pendingTargetUrl() ?? '/';
    await this.router.navigateByUrl(targetUrl);
  }

  private startRequest(): void {
    this.errorMessage.set('');
    this.noticeMessage.set('');
    this.isBusy.set(true);
  }

  private showError(error: unknown): void {
    const authError = toAuthError(error);
    if (authError.code === 'cancelled') return; // the person closed the Google window or the fingerprint prompt: nothing to report
    this.errorMessage.set(authError.message);
  }

  private pickTargetUrl(profile: User): string {
    const returnUrl = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
    return returnUrl ?? roleHomeUrl(profile.role);
  }

  /** The route guard sends unapproved companies here with ?reason=pending-approval. */
  private readNoticeFromUrl(): string {
    const reason = this.route.snapshot.queryParamMap.get('reason');
    return reason === PENDING_APPROVAL_REASON ? PENDING_APPROVAL_NOTICE : '';
  }
}
