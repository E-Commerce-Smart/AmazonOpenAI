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
import { AuthShowcaseComponent } from '../../components/auth-showcase.component';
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
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent, AuthShowcaseComponent, BiometricOfferComponent],
  template: `
    <div class="auth-page">
    <div class="auth-split">
    <app-auth-showcase heading="Start planning today" text="Create a free account as a customer, a company or a service provider." />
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
              <input type="password" autocomplete="new-password" [formControl]="accountForm.controls.password" />
            </app-form-field>
            @if (accountForm.controls.password.value) {
              <div class="meter" [attr.data-strength]="strength()" aria-hidden="true"><span></span><span></span><span></span></div>
              <p class="strength" [attr.data-strength]="strength()">Password strength: {{ strengthLabel() }}</p>
            }

            <app-form-field label="Confirm password" [control]="accountForm.controls.confirmPassword" [required]="true">
              <input type="password" autocomplete="new-password" [formControl]="accountForm.controls.confirmPassword" />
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
    </div>
    </div>
  `,
  styleUrl: '../../auth-shared.scss',
  styles: `
    /* Progress: one bar for each step. */
    .steps { display: flex; gap: var(--space-1); margin: 0 0 var(--space-4); padding: 0; list-style: none; }
    .steps li { flex: 1; block-size: 0.3rem; border-radius: 999px; background: var(--auth-line); transition: background var(--speed) var(--ease); }
    .steps li.done, .steps li.current { background: var(--auth-brand); }
    .steps li.current { opacity: 0.55; }

    /* Account type cards. The real radio button stays for keyboards and screen readers, but is not drawn. */
    fieldset { display: grid; gap: var(--space-2); margin: 0 0 var(--space-3); padding: 0; border: 0; }
    legend { padding: 0; margin-block-end: var(--space-2); font-weight: 600; }
    .type { position: relative; display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); cursor: pointer; border: 1.5px solid var(--auth-line); border-radius: 0.9rem; transition: border-color var(--speed) var(--ease), background var(--speed) var(--ease); }
    .type:hover { border-color: color-mix(in srgb, var(--auth-brand) 45%, var(--auth-line)); }
    .type input { position: absolute; opacity: 0; inline-size: 1px; block-size: 1px; }
    .type:focus-within { outline: 3px solid var(--auth-peach); outline-offset: 2px; }
    .type.selected { border-color: var(--auth-brand); background: var(--auth-soft); }
    .type-text { display: grid; gap: 0.15rem; flex: 1; }
    .type-text small { color: var(--auth-muted); }
    .type::after { content: ''; flex: none; inline-size: 1.25rem; block-size: 1.25rem; border: 2px solid var(--auth-line); border-radius: 50%; transition: all var(--speed) var(--ease); }
    .type.selected::after { border-color: var(--auth-brand); background: var(--auth-brand) radial-gradient(circle, var(--auth-card) 35%, transparent 40%); }

    .buttons { display: flex; gap: var(--space-2); margin-block-start: var(--space-4); }
    .buttons button { flex: 1; }

    .meter { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-1); margin: 0 0 var(--space-1); }
    .meter span { block-size: 0.3rem; border-radius: 999px; background: var(--auth-line); }
    .meter[data-strength='weak'] span:nth-child(1) { background: var(--c-danger); }
    .meter[data-strength='medium'] span:nth-child(-n + 2) { background: var(--c-warning); }
    .meter[data-strength='strong'] span { background: var(--c-success); }
    .strength { margin: 0 0 var(--space-3); color: var(--auth-muted); font-size: 0.9rem; }
    .strength[data-strength='weak'] { color: var(--c-danger); }
    .strength[data-strength='strong'] { color: var(--c-success); }

    .message { color: var(--auth-muted); }
    .button-link { display: flex; align-items: center; justify-content: center; min-block-size: 2.9rem; margin-block-start: var(--space-3); font-weight: 600; text-decoration: none; color: var(--auth-button-text); border-radius: 0.75rem; background: var(--auth-button); }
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
