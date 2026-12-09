// Page #36   |   Owner: Eyad   |   URL: /auth/login
// Three ways in, all start with the email: (1) email + password, (2) email + face scan, (3) email + passkey (fingerprint / Face ID).
// Google stays as an extra button. The face and passkey choices are hidden when the browser cannot do them.
// The page only calls AuthService: it never stores a password or a token.
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { toAuthError } from '@core/auth/auth-error';
import type { User } from '@data/models/user.model';
import { FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { BiometricOfferComponent } from '../../components/biometric-offer.component';
import { FaceScanDialogComponent } from '../../components/face-scan-dialog.component';
import { roleHomeUrl, safeReturnUrl } from '../../services/auth-redirect';
import { MIN_PASSWORD_LENGTH } from '../../services/password-strength';

const PENDING_APPROVAL_REASON = 'pending-approval';
const PENDING_APPROVAL_NOTICE = 'An admin has to approve your company first. We will let you in as soon as it is approved.';
const RESET_EMAIL_SENT_NOTICE = 'If an account exists for this email, we sent a link to reset the password.';
const TYPE_EMAIL_FIRST_MESSAGE = 'Type your email above first, then press "Forgot password?".';
const TYPE_EMAIL_FOR_METHOD_MESSAGE = 'Type your email above first.';
// Face and passkey only unlock the session that this browser keeps (see core/auth README), so another email cannot use them here.
const NOT_ENABLED_HERE_MESSAGE =
  'Face and passkey login work on the device where you turned them on, for that account. On this device, log in with your password first.';

type LoginMethod = 'password' | 'face' | 'passkey';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent, PageHeaderComponent, BiometricOfferComponent, FaceScanDialogComponent],
  template: `
    <section class="card">
      <app-page-header title="Log in" subtitle="Welcome back to Smart Event Platform" />

      @if (pendingTargetUrl()) {
        <app-biometric-offer (finished)="onOfferFinished()" />
      } @else {
        @if (noticeMessage()) {
          <p class="notice" role="status">{{ noticeMessage() }}</p>
        }
        @if (errorMessage()) {
          <p class="error" role="alert">{{ errorMessage() }}</p>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <app-form-field label="Email" [control]="form.controls.email" [required]="true">
            <input type="email" autocomplete="email" [formControl]="form.controls.email" />
          </app-form-field>

          <fieldset class="methods">
            <legend>Log in with</legend>
            <button type="button" [class.selected]="method() === 'password'" [attr.aria-pressed]="method() === 'password'" (click)="onMethodClick('password')">Password</button>
            @if (faceSupported()) {
              <button type="button" [class.selected]="method() === 'face'" [attr.aria-pressed]="method() === 'face'" (click)="onMethodClick('face')">Face</button>
            }
            @if (passkeySupported()) {
              <button type="button" [class.selected]="method() === 'passkey'" [attr.aria-pressed]="method() === 'passkey'" (click)="onMethodClick('passkey')">Passkey</button>
            }
          </fieldset>

          @switch (method()) {
            @case ('face') {
              <p class="method-help">We look at your face with the camera, only on this device. Nothing is sent anywhere.</p>
              <button type="button" class="primary" [disabled]="isBusy() || isFaceScanOpen()" (click)="onFaceClick()">Scan my face</button>
            }
            @case ('passkey') {
              <p class="method-help">Use the fingerprint or Face ID of this device.</p>
              <button type="button" class="primary" [disabled]="isBusy()" (click)="onPasskeyClick()">
                {{ isBusy() ? 'Please wait...' : 'Use fingerprint / Face ID' }}
              </button>
            }
            @default {
              <app-form-field label="Password" [control]="form.controls.password" [required]="true">
                <input type="password" autocomplete="current-password" [formControl]="form.controls.password" />
              </app-form-field>

              <button type="submit" class="primary" [disabled]="isBusy()">
                {{ isBusy() ? 'Please wait...' : 'Log in' }}
              </button>
              <button type="button" class="link" [disabled]="isBusy()" (click)="onForgotPasswordClick()">Forgot password?</button>
            }
          }
        </form>

        @if (savedAccountEmail()) {
          <p class="saved-account">
            Saved account: {{ savedAccountEmail() }}.
            <button type="button" class="link" [disabled]="isBusy()" (click)="onUseAnotherAccountClick()">Use another account</button>
            @if (canUnlockWithFace()) {
              <button type="button" class="link" [disabled]="isBusy()" (click)="onRemoveFaceClick()">Turn off face unlock</button>
            }
          </p>
        }

        <p class="divider">or</p>

        <button type="button" class="secondary" [disabled]="isBusy()" (click)="onGoogleClick()">Continue with Google</button>

        <p class="switch">New here? <a routerLink="/auth/register">Create an account</a></p>
      }

      @if (isFaceScanOpen()) {
        <app-face-scan-dialog mode="unlock" (succeeded)="onFaceUnlocked($event)" (closed)="isFaceScanOpen.set(false)" />
      }
    </section>
  `,
  styles: `
    .card { max-inline-size: 28rem; margin: var(--space-5) auto; padding: var(--space-4); background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius); }
    input { inline-size: 100%; padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-bg); color: var(--c-text); font: inherit; box-sizing: border-box; }
    button { font: inherit; cursor: pointer; border-radius: var(--radius); padding: var(--space-2) var(--space-3); }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    .methods { display: flex; gap: var(--space-2); margin: 0 0 var(--space-3); padding: 0; border: 0; }
    .methods legend { padding: 0; margin-block-end: var(--space-1); color: var(--c-muted); }
    .methods button { flex: 1; background: transparent; color: var(--c-text); border: 1px solid var(--c-border); }
    .methods button.selected { background: var(--c-accent); color: #fff; border-color: var(--c-accent); }
    .method-help { color: var(--c-muted); }
    .saved-account { text-align: center; color: var(--c-muted); }
    .primary { inline-size: 100%; background: var(--c-accent); color: #fff; border: 0; }
    .secondary { inline-size: 100%; background: transparent; color: var(--c-text); border: 1px solid var(--c-border); }
    .link { background: none; border: 0; color: var(--c-accent); padding: var(--space-2) 0; }
    .divider { text-align: center; color: var(--c-muted); }
    .switch { text-align: center; color: var(--c-muted); }
    .error { color: var(--c-danger); }
    .notice { color: var(--c-success); }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly passkeySupported = this.auth.passkeySupported;
  protected readonly faceSupported = this.auth.faceSupported;
  protected readonly canUnlockWithFace = this.auth.canUnlockWithFace;
  protected readonly savedAccountEmail = this.auth.savedAccountEmail;

  protected readonly form = new FormGroup({
    // The account saved on this browser is the one that can use the face / passkey, so we start with its email.
    email: new FormControl(this.auth.savedAccountEmail() ?? '', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)] }),
  });

  /** Which of the three ways in is selected. Only the password works on every browser, so it is the first. */
  protected readonly method = signal<LoginMethod>('password');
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

  protected onMethodClick(method: LoginMethod): void {
    this.errorMessage.set('');
    this.method.set(method);
  }

  protected async onPasskeyClick(): Promise<void> {
    if (!this.isEmailReadyForSensor()) return;
    await this.signIn(() => this.auth.loginWithPasskey());
  }

  protected async onOfferFinished(): Promise<void> {
    await this.goToPendingTarget();
  }

  protected onFaceClick(): void {
    this.errorMessage.set('');
    this.noticeMessage.set('');
    if (!this.isEmailReadyForSensor()) return;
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

  /** The email must be typed, and it must be the account whose passkey / face this browser keeps. */
  private isEmailReadyForSensor(): boolean {
    const emailControl = this.form.controls.email;
    if (emailControl.invalid) {
      emailControl.markAsTouched();
      this.errorMessage.set(TYPE_EMAIL_FOR_METHOD_MESSAGE);
      return false;
    }
    if (!this.auth.isSavedAccount(emailControl.value)) {
      this.errorMessage.set(NOT_ENABLED_HERE_MESSAGE);
      return false;
    }
    return true;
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
