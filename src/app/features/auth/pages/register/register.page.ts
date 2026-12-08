// Page #37   |   Owner: Eyad   |   URL: /auth/register
// 3 steps: account type -> your details -> company details (company / provider only).
// The page only calls AuthService.register(): it never stores the password anywhere.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, type SelfServiceRole } from '@core/auth/auth.service';
import { toAuthError } from '@core/auth/auth-error';
import { phone } from '@core/validation/validators';
import { FormFieldComponent, PageHeaderComponent } from '@shared/ui';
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
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent, PageHeaderComponent],
  template: `
    <section class="card">
      @if (registeredCompany()) {
        <app-page-header title="Thanks!" />
        <p role="status">An admin will review your account. You can log in as soon as it is approved.</p>
        <a routerLink="/auth/login">Go to log in</a>
      } @else if (isOfferingPasskey()) {
        <app-page-header title="Account created" />
        <p role="status">Welcome! Next time you can log in with your fingerprint or Face ID instead of typing your password.</p>
        @if (errorMessage()) {
          <p class="error" role="alert">{{ errorMessage() }}</p>
        }
        <div class="buttons">
          <button type="button" class="secondary" [disabled]="isBusy()" (click)="onSkipPasskeyClick()">Not now</button>
          <button type="button" class="primary" [disabled]="isBusy()" (click)="onEnablePasskeyClick()">
            {{ isBusy() ? 'Please wait...' : 'Enable fingerprint / Face ID' }}
          </button>
        </div>
      } @else {
        <app-page-header title="Create your account" [subtitle]="'Step ' + step() + ' of ' + totalSteps()" />

        @if (errorMessage()) {
          <p class="error" role="alert">{{ errorMessage() }}</p>
        }

        @if (step() === 1) {
          <fieldset class="types">
            <legend>I want to join as</legend>
            @for (option of accountTypes; track option.value) {
              <label class="type" [class.selected]="accountType() === option.value">
                <input type="radio" name="accountType" [value]="option.value" [checked]="accountType() === option.value" (change)="onAccountTypeChange(option.value)" />
                <span><strong>{{ option.title }}</strong><br /><small>{{ option.description }}</small></span>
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
  `,
  styles: `
    .card { max-inline-size: 32rem; margin: var(--space-5) auto; padding: var(--space-4); background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius); }
    input[type='text'], input[type='email'], input[type='tel'], input[type='password'], input[type='url'], textarea { inline-size: 100%; padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-bg); color: var(--c-text); font: inherit; box-sizing: border-box; }
    fieldset { border: 0; padding: 0; margin: 0 0 var(--space-3); display: grid; gap: var(--space-2); }
    .type { display: flex; gap: var(--space-3); align-items: flex-start; padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); cursor: pointer; }
    .type.selected { border-color: var(--c-accent); }
    .buttons { display: flex; gap: var(--space-2); justify-content: flex-end; margin-block-start: var(--space-3); }
    button { font: inherit; cursor: pointer; border-radius: var(--radius); padding: var(--space-2) var(--space-4); }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    .primary { background: var(--c-accent); color: #fff; border: 0; }
    .secondary { background: transparent; color: var(--c-text); border: 1px solid var(--c-border); }
    .strength { margin: 0 0 var(--space-3); color: var(--c-muted); }
    .strength[data-strength='weak'] { color: var(--c-danger); }
    .strength[data-strength='strong'] { color: var(--c-success); }
    .error { color: var(--c-danger); }
    .switch { text-align: center; color: var(--c-muted); }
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
  /** True after a company / provider signed up: they see the "an admin will review" message. */
  protected readonly registeredCompany = signal(false);
  /** True after a customer signed up on a device that can do fingerprint / Face ID: we offer to enable it. */
  protected readonly isOfferingPasskey = signal(false);

  protected readonly needsCompany = computed(() => this.accountType() !== 'customer');
  protected readonly totalSteps = computed(() => (this.needsCompany() ? STEP_COMPANY : STEP_DETAILS));
  protected readonly isLastStep = computed(() => this.step() === this.totalSteps());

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

    if (this.needsCompany()) {
      this.registeredCompany.set(true); // they are signed out until an admin approves them
      return;
    }
    if (this.auth.passkeySupported()) {
      this.isOfferingPasskey.set(true); // customers are already logged in: offer the sensor before they leave
      return;
    }
    await this.router.navigateByUrl('/');
  }

  protected async onEnablePasskeyClick(): Promise<void> {
    this.errorMessage.set('');
    this.isBusy.set(true);
    try {
      await this.auth.enablePasskey();
      await this.router.navigateByUrl('/');
    } catch (error) {
      const authError = toAuthError(error);
      if (authError.code !== 'cancelled') this.errorMessage.set(authError.message); // closing the prompt is not an error
    } finally {
      this.isBusy.set(false);
    }
  }

  protected async onSkipPasskeyClick(): Promise<void> {
    await this.router.navigateByUrl('/');
  }
}
