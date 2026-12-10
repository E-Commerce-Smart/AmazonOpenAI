// Page #37   |   Owner: Eyad   |   URL: /auth/register
// 3 steps: account type -> your details -> company details (company / provider only).
// Every role then gets the offer to turn on a passkey (fingerprint / Face ID) and the face login, before the sign-up ends.
// The page only calls AuthService.register(): it never stores the password anywhere.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, type SelfServiceRole } from '@core/auth/auth.service';
import { toAuthError } from '@core/auth/auth-error';
import { phone } from '@core/validation/validators';
import { FormFieldComponent } from '@shared/ui';
import { AuthStageComponent } from '../../components/auth-stage.component';
import { BiometricOfferComponent } from '../../components/biometric-offer.component';
import { OPTIONAL_WEB_URL, passwordsMatch } from '../../services/auth-validators';
import { PASSWORD_RULE, passwordStrength, type PasswordStrength } from '../../services/password-strength';

interface AccountTypeOption {
  value: SelfServiceRole;
  title: string;
  description: string;
}

const ACCOUNT_TYPES: AccountTypeOption[] = [
  { value: 'customer', title: 'Customer', description: 'Rent or buy equipment and plan your events.' },
  { value: 'company', title: 'Company', description: 'Rent out and sell your equipment. An admin approves your account first.' },
  { value: 'provider', title: 'Service provider', description: 'Offer services, venues or catering. An admin approves your account first.' },
];

const STEP_ACCOUNT_TYPE = 1;
const STEP_DETAILS = 2;
const STEP_COMPANY = 3;
const STRENGTH_LABELS: Record<PasswordStrength, string> = { weak: 'Weak', medium: 'Medium', strong: 'Strong' };

@Component({
  selector: 'app-register-page',
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent, AuthStageComponent, BiometricOfferComponent],
  template: `
    <app-auth-stage>
    <section class="auth-panel">
      @if (registeredCompany()) {
        <header class="auth-header"><h1>Thanks!</h1></header>
        <p role="status" class="message">An admin will review your account. You can log in as soon as it is approved.</p>
        <a routerLink="/auth/login" class="button-link">Go to log in</a>
      } @else if (isOfferingBiometrics()) {
        <header class="auth-header">
          <h1>Account created</h1>
          <p class="auth-sub">One last step: secure your account</p>
        </header>
        @if (needsCompany()) {
          <p role="status">An admin will review your account first. You can already set up your passkey and face login now.</p>
        }
        <app-biometric-offer (finished)="onOfferFinished()" />
      } @else {
        <header class="auth-header">
          <h1>Create your account</h1>
          <p class="auth-sub">Step {{ step() }} of {{ totalSteps() }}</p>
        </header>
        <ol class="steps" aria-hidden="true">
          @for (number of stepNumbers(); track number) {
            <li [class.done]="number < step()" [class.current]="number === step()"></li>
          }
        </ol>

        @if (errorMessage()) {
          <p class="error" role="alert">{{ errorMessage() }}</p>
        }

        @if (step() === 1) {
          <fieldset class="types">
            <legend>I want to join as</legend>
            @for (option of accountTypes; track option.value) {
              <label class="type" [class.selected]="accountType() === option.value">
                <input type="radio" name="accountType" [value]="option.value" [checked]="accountType() === option.value" (change)="onAccountTypeChange(option.value)" />
                <span class="type-text"><strong>{{ option.title }}</strong><small>{{ option.description }}</small></span>
              </label>
            }
          </fieldset>
        }

        @if (step() === 2) {
          <form [formGroup]="accountForm" novalidate>
            <app-form-field label="Full name" [control]="accountForm.controls.fullName" [required]="true">
              <input type="text" autocomplete="name" [formControl]="accountForm.controls.fullName" />
            </app-form-field>

            <app-form-field label="Email" [control]="accountForm.controls.email" [required]="true">
              <input type="email" autocomplete="email" [formControl]="accountForm.controls.email" />
            </app-form-field>

            <app-form-field label="Phone" [control]="accountForm.controls.phone" [required]="needsCompany()" hint="Example: 0791234567">
              <input type="tel" autocomplete="tel" [formControl]="accountForm.controls.phone" />
            </app-form-field>

            <app-form-field label="Password" [control]="accountForm.controls.password" [required]="true" hint="At least 8 characters with letters and numbers.">
                <div class="password-box">
                  <input [type]="isPasswordShown() ? 'text' : 'password'" autocomplete="new-password" [formControl]="accountForm.controls.password" />
                  <button type="button" class="eye" [attr.aria-label]="isPasswordShown() ? 'Hide password' : 'Show password'" [attr.aria-pressed]="isPasswordShown()" (click)="isPasswordShown.update(isShown => !isShown)">
                    @if (isPasswordShown()) {
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c5 0 8.5 4 9.5 7a11 11 0 0 1-2.6 3.9M6.6 6.7A11 11 0 0 0 2.5 12c1 3 4.5 7 9.5 7 1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>
                    } @else {
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12C3.5 9 7 5 12 5s8.5 4 9.5 7c-1 3-4.5 7-9.5 7s-8.5-4-9.5-7z"/><circle cx="12" cy="12" r="3"/></svg>
                    }
                  </button>
                </div>
            </app-form-field>
            @if (accountForm.controls.password.value) {
              <div class="meter" [attr.data-strength]="strength()" aria-hidden="true"><span></span><span></span><span></span></div>
              <p class="strength" [attr.data-strength]="strength()">Password strength: {{ strengthLabel() }}</p>
            }

            <app-form-field label="Confirm password" [control]="accountForm.controls.confirmPassword" [required]="true">
                <div class="password-box">
                  <input [type]="isConfirmPasswordShown() ? 'text' : 'password'" autocomplete="new-password" [formControl]="accountForm.controls.confirmPassword" />
                  <button type="button" class="eye" [attr.aria-label]="isConfirmPasswordShown() ? 'Hide password' : 'Show password'" [attr.aria-pressed]="isConfirmPasswordShown()" (click)="isConfirmPasswordShown.update(isShown => !isShown)">
                    @if (isConfirmPasswordShown()) {
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c5 0 8.5 4 9.5 7a11 11 0 0 1-2.6 3.9M6.6 6.7A11 11 0 0 0 2.5 12c1 3 4.5 7 9.5 7 1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>
                    } @else {
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12C3.5 9 7 5 12 5s8.5 4 9.5 7c-1 3-4.5 7-9.5 7s-8.5-4-9.5-7z"/><circle cx="12" cy="12" r="3"/></svg>
                    }
                  </button>
                </div>
            </app-form-field>
            @if (accountForm.hasError('passwordMismatch') && accountForm.controls.confirmPassword.touched) {
              <p class="error" role="alert">The two passwords are not the same.</p>
            }
          </form>
        }

        @if (step() === 3) {
          <form [formGroup]="companyForm" novalidate>
            <app-form-field label="Company name" [control]="companyForm.controls.companyName" [required]="true">
              <input type="text" autocomplete="organization" [formControl]="companyForm.controls.companyName" />
            </app-form-field>

            <app-form-field label="City" [control]="companyForm.controls.city" [required]="true">
              <input type="text" [formControl]="companyForm.controls.city" />
            </app-form-field>

            <app-form-field label="Description" [control]="companyForm.controls.description" [required]="true" hint="Tell customers what you offer (10 to 500 characters).">
              <textarea rows="4" [formControl]="companyForm.controls.description"></textarea>
            </app-form-field>

            <app-form-field label="Logo URL" [control]="companyForm.controls.logoUrl" hint="Optional. A link that starts with https://">
              <input type="url" [formControl]="companyForm.controls.logoUrl" />
            </app-form-field>
          </form>
        }

        <div class="buttons">
          @if (step() > 1) {
            <button type="button" class="secondary" [disabled]="isBusy()" (click)="goBack()">Back</button>
          }
          @if (isLastStep()) {
            <button type="button" class="primary" [disabled]="isBusy()" (click)="onSubmitClick()">
              {{ isBusy() ? 'Please wait...' : 'Create account' }}
            </button>
          } @else {
            <button type="button" class="primary" (click)="goNext()">Next</button>
          }
        </div>

        <p class="switch">Already have an account? <a routerLink="/auth/login">Log in</a></p>
      }
    </section>
    </app-auth-stage>
  `,
  styleUrl: '../../auth-shared.scss',
  styles: `
    /* Progress: one bar for each step. */
    .steps { display: flex; gap: 6px; margin: 0 0 22px; padding: 0; list-style: none; }
    .steps li { flex: 1; block-size: 4px; border-radius: 999px; background: var(--v-line); transition: background 0.3s; }
    .steps li.done, .steps li.current { background: var(--v-gold); }
    .steps li.current { opacity: 0.6; }

    /* Account type cards. The real radio button stays for keyboards and screen readers, but is not drawn. */
    fieldset { display: grid; gap: 10px; margin: 0 0 18px; padding: 0; border: 0; }
    legend { padding: 0; margin-block-end: 10px; font-weight: 700; font-size: 15px; }
    .type { position: relative; display: flex; align-items: center; gap: 14px; padding: 14px 16px; cursor: pointer; background: var(--v-field); border: 1.5px solid var(--v-line); border-radius: 14px; transition: border-color 0.25s, background 0.25s, transform 0.25s; }
    .type:hover { border-color: rgb(244 190 130 / 0.4); transform: translateY(-1px); }
    .type input { position: absolute; opacity: 0; inline-size: 1px; block-size: 1px; }
    .type:focus-within { outline: 2px solid var(--v-gold); outline-offset: 3px; }
    .type.selected { border-color: rgb(244 190 130 / 0.85); background: rgb(244 190 130 / 0.12); }
    .type-text { display: grid; gap: 2px; flex: 1; }
    .type-text small { color: var(--v-muted); line-height: 1.4; }
    .type::after { content: ''; flex: none; inline-size: 20px; block-size: 20px; border: 2px solid var(--v-line); border-radius: 50%; transition: all 0.25s; }
    .type.selected::after { border-color: var(--v-gold); background: var(--v-gold) radial-gradient(circle, #241b24 35%, transparent 40%); }

    .buttons { display: flex; gap: 10px; margin-block-start: 8px; }
    .buttons button { flex: 1; margin-block-start: 0; }

    .meter { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin: -6px 0 6px; }
    .meter span { block-size: 4px; border-radius: 999px; background: var(--v-line); }
    .meter[data-strength='weak'] span:nth-child(1) { background: #ff8a7a; }
    .meter[data-strength='medium'] span:nth-child(-n + 2) { background: var(--v-gold); }
    .meter[data-strength='strong'] span { background: #7fdca9; }
    .strength { margin: 0 0 16px; font-size: 13px; color: var(--v-muted); }
    .strength[data-strength='weak'] { color: #ffb0a4; }
    .strength[data-strength='strong'] { color: #9be3bc; }

    .message { text-align: center; color: var(--v-muted); }
    .button-link { display: flex; align-items: center; justify-content: center; block-size: 52px; margin-block-start: 18px; font-weight: 800; text-decoration: none; color: #241b24; background: var(--v-grad); border-radius: 14px; box-shadow: 0 8px 22px rgb(0 0 0 / 0.35), inset 0 1px 0 rgb(255 255 255 / 0.55); }
    @media (prefers-reduced-motion: reduce) { .type, .steps li { transition: none; } }
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly accountTypes = ACCOUNT_TYPES;

  protected readonly accountForm = new FormGroup(
    {
      fullName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(60)] }),
      email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
      phone: new FormControl('', { nonNullable: true, validators: [phone] }),
      password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PASSWORD_RULE)] }),
      confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: passwordsMatch },
  );

  protected readonly companyForm = new FormGroup({
    companyName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10), Validators.maxLength(500)] }),
    logoUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(OPTIONAL_WEB_URL)] }),
  });

  protected readonly step = signal(STEP_ACCOUNT_TYPE);
  protected readonly accountType = signal<SelfServiceRole>('customer');
  protected readonly isBusy = signal(false);
  /** The eye buttons show a password as text for a moment. */
  protected readonly isPasswordShown = signal(false);
  protected readonly isConfirmPasswordShown = signal(false);
  protected readonly errorMessage = signal('');
  /** True when the whole sign-up is over for a company / provider: they see the "an admin will review" message. */
  protected readonly registeredCompany = signal(false);
  /** True after ANY account type signed up on a device that can do a passkey or face login: we offer to turn them on. */
  protected readonly isOfferingBiometrics = signal(false);

  protected readonly needsCompany = computed(() => this.accountType() !== 'customer');
  protected readonly totalSteps = computed(() => (this.needsCompany() ? STEP_COMPANY : STEP_DETAILS));
  protected readonly isLastStep = computed(() => this.step() === this.totalSteps());
  /** 1, 2 (and 3 for a company): one bar of the progress line for each step. */
  protected readonly stepNumbers = computed(() => Array.from({ length: this.totalSteps() }, (_, index) => index + 1));

  protected strength(): PasswordStrength {
    return passwordStrength(this.accountForm.controls.password.value);
  }

  protected strengthLabel(): string {
    return STRENGTH_LABELS[this.strength()];
  }

  protected onAccountTypeChange(type: SelfServiceRole): void {
    this.accountType.set(type);
    // A company needs a phone number for its public profile; a customer may leave it empty.
    const phoneControl = this.accountForm.controls.phone;
    phoneControl.setValidators(type === 'customer' ? [phone] : [Validators.required, phone]);
    phoneControl.updateValueAndValidity();
  }

  protected goNext(): void {
    if (this.step() === STEP_DETAILS && this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();
      return;
    }
    this.step.update((step) => step + 1);
  }

  protected goBack(): void {
    this.errorMessage.set('');
    this.step.update((step) => step - 1);
  }

  protected async onSubmitClick(): Promise<void> {
    const currentForm = this.step() === STEP_COMPANY ? this.companyForm : this.accountForm;
    if (currentForm.invalid) {
      currentForm.markAllAsTouched(); // shows every field error, sends nothing
      return;
    }
    this.errorMessage.set('');
    this.isBusy.set(true);
    try {
      await this.createAccount();
    } catch (error) {
      this.errorMessage.set(toAuthError(error).message);
    } finally {
      this.isBusy.set(false);
    }
  }

  private async createAccount(): Promise<void> {
    const account = this.accountForm.getRawValue();
    const company = this.companyForm.getRawValue();
    const role = this.accountType();

    await this.auth.register({
      email: account.email,
      password: account.password,
      displayName: account.fullName,
      phone: account.phone,
      role,
      company: this.needsCompany() ? { name: company.companyName, city: company.city, description: company.description, logoUrl: company.logoUrl } : undefined,
    });

    if (this.auth.passkeySupported() || this.auth.faceSupported()) {
      this.isOfferingBiometrics.set(true); // every role: the sign-up session is still open, so offer the passkey and the face before they leave
      return;
    }
    await this.finishSignUp();
  }

  protected async onOfferFinished(): Promise<void> {
    this.isOfferingBiometrics.set(false);
    await this.finishSignUp();
  }

  /** Customers are already logged in and go home. Companies and providers are logged out until an admin approves them. */
  private async finishSignUp(): Promise<void> {
    if (!this.needsCompany()) {
      await this.router.navigateByUrl('/');
      return;
    }
    try {
      await this.auth.finishSetup();
    } catch {
      // The account exists already: a failed sign-out must not hide the thank-you message.
    }
    this.registeredCompany.set(true);
  }
}
