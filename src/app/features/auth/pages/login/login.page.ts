// Page #36   |   Owner: Eyad   |   URL: /auth/login
// Three ways in, all start with the email: (1) email + password, (2) email + face scan, (3) email + passkey (fingerprint / Face ID).
// Google stays as an extra button. The face and passkey choices are hidden when the browser cannot do them.
// The page only calls AuthService: it never stores a password or a token.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { toAuthError } from '@core/auth/auth-error';
import type { User } from '@data/models/user.model';
import { FormFieldComponent } from '@shared/ui';
import { AuthStageComponent } from '../../components/auth-stage.component';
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
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent, AuthStageComponent, BiometricOfferComponent, FaceScanDialogComponent],
  template: `
    <app-auth-stage>
    <section class="auth-panel">
      <header class="auth-header">
        <h1>Log in</h1>
        <p class="auth-sub">Welcome back to Velora</p>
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

        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <app-form-field label="Email" [control]="form.controls.email" [required]="true">
            <input type="email" autocomplete="email" [formControl]="form.controls.email" />
          </app-form-field>

          <fieldset class="methods">
            <legend>Log in with</legend>
            <div class="seg" [style.--count]="methodCount()" [style.--index]="methodIndex()">
              <span class="pill" aria-hidden="true"></span>
              <button type="button" [class.on]="method() === 'password'" [attr.aria-pressed]="method() === 'password'" (click)="onMethodClick('password')">Password</button>
              @if (faceSupported()) {
                <button type="button" [class.on]="method() === 'face'" [attr.aria-pressed]="method() === 'face'" (click)="onMethodClick('face')">Face</button>
              }
              @if (passkeySupported()) {
                <button type="button" [class.on]="method() === 'passkey'" [attr.aria-pressed]="method() === 'passkey'" (click)="onMethodClick('passkey')">Passkey</button>
              }
            </div>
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
                <div class="password-box">
                  <input [type]="isPasswordShown() ? 'text' : 'password'" autocomplete="current-password" [formControl]="form.controls.password" />
                  <button type="button" class="eye" [attr.aria-label]="isPasswordShown() ? 'Hide password' : 'Show password'" [attr.aria-pressed]="isPasswordShown()" (click)="togglePassword()">
                    @if (isPasswordShown()) {
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c5 0 8.5 4 9.5 7a11 11 0 0 1-2.6 3.9M6.6 6.7A11 11 0 0 0 2.5 12c1 3 4.5 7 9.5 7 1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>
                    } @else {
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12C3.5 9 7 5 12 5s8.5 4 9.5 7c-1 3-4.5 7-9.5 7s-8.5-4-9.5-7z"/><circle cx="12" cy="12" r="3"/></svg>
                    }
                  </button>
                </div>
              </app-form-field>

              <button type="submit" class="primary" [disabled]="isBusy()">
                {{ isBusy() ? 'Please wait...' : 'Log in' }}
              </button>
              <button type="button" class="link" [disabled]="isBusy()" (click)="onForgotPasswordClick()">Forgot password?</button>
            }
          }
        </form>

        <p class="divider">or</p>

        <button type="button" class="secondary" [disabled]="isBusy()" (click)="onGoogleClick()">Continue with Google</button>

        <p class="switch">New here? <a routerLink="/auth/register">Create an account</a></p>
      }

      @if (isFaceScanOpen()) {
        <app-face-scan-dialog mode="unlock" (succeeded)="onFaceUnlocked($event)" (closed)="isFaceScanOpen.set(false)" />
      }
    </section>
    </app-auth-stage>
  `,
  styleUrl: '../../auth-shared.scss',
  styles: `
    /* The three ways to log in: one control with a pill that slides to the chosen way. */
    .methods { margin: 12px 0 6px; padding: 0; border: 0; }
    /* The label stays for screen readers; the three buttons explain themselves. */
    .methods legend { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
    .seg { position: relative; display: grid; grid-template-columns: repeat(var(--count), 1fr); padding: 4px; background: var(--v-field); border: 1px solid var(--v-line); border-radius: 16px; box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.35); }
    .seg button { position: relative; z-index: 1; block-size: 40px; padding: 0; font-size: 14px; font-weight: 600; color: var(--v-muted); background: none; border: 0; border-radius: 12px; transition: color 0.3s; }
    .seg button.on { color: var(--v-gold); }
    .pill { position: absolute; inset-block: 4px; inset-inline-start: 4px; inline-size: calc((100% - 8px) / var(--count)); transform: translateX(calc(var(--index) * 100%)); background: linear-gradient(180deg, rgb(244 190 130 / 0.22), rgb(244 190 130 / 0.1)); border: 1px solid rgb(244 190 130 / 0.35); border-radius: 12px; transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1); }
    :host-context([dir='rtl']) .pill { transform: translateX(calc(var(--index) * -100%)); }
    .method-help { margin: 12px 0 4px; font-size: 14px; color: var(--v-muted); }
    .methods + .method-help, .methods + app-form-field { margin-block-start: 12px; }
    .link { display: block; margin-inline: auto; }
    form .link { margin-inline: 0; margin-block-start: 8px; }
    @media (prefers-reduced-motion: reduce) { .pill, .seg button { transition: none; } }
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

  /** The eye button shows the password as text for a moment. */
  protected readonly isPasswordShown = signal(false);

  protected readonly form = new FormGroup({
    // The account saved on this browser is the one that can use the face / passkey, so we start with its email.
    email: new FormControl(this.auth.savedAccountEmail() ?? '', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)] }),
  });

  /** Which of the three ways in is selected. Only the password works on every browser, so it is the first. */
  protected readonly method = signal<LoginMethod>('password');
  /** How many ways are shown, and the place of the chosen one: the sliding pill uses both numbers. */
  protected readonly methodCount = computed(() => 1 + (this.faceSupported() ? 1 : 0) + (this.passkeySupported() ? 1 : 0));
  protected readonly methodIndex = computed(() => {
    if (this.method() === 'password') return 0;
    if (this.method() === 'face') return 1;
    return this.faceSupported() ? 2 : 1;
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

  protected togglePassword(): void {
    this.isPasswordShown.update((isShown) => !isShown);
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
