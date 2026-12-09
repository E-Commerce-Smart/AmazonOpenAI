// Page #37   |   Owner: Eyad   |   URL: /auth/register
// 3 steps: account type -> your details -> company details (company / provider only).
// The page only calls AuthService.register(): it never stores the password anywhere.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, type SelfServiceRole } from '@core/auth/auth.service';
import { toAuthError } from '@core/auth/auth-error';
import { phone } from '@core/validation/validators';
import { FormFieldComponent } from '@shared/ui';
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
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent, BiometricOfferComponent],
  template: `
    <div class="auth-page">
    <section class="auth-card" [class.wide]="step() > 1">
      @if (registeredCompany()) {
        <header class="auth-header">
          <span class="auth-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg></span>
          <h1>Thanks!</h1>
        </header>
        <p role="status" class="message">An admin will review your account. You can log in as soon as it is approved.</p>
        <a routerLink="/auth/login" class="button-link">Go to log in</a>
      } @else if (isOfferingBiometrics()) {
        <header class="auth-header">
          <span class="auth-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg></span>
          <h1>Account created</h1>
        </header>
        <app-biometric-offer (finished)="onOfferFinished()" />
      } @else {
        <header class="auth-header">
          <span class="auth-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" x2="19" y1="8" y2="14" /><line x1="22" x2="16" y1="11" y2="11" /></svg>
          </span>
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
                <span class="type-icon" aria-hidden="true">
                  <svg class="icon" viewBox="0 0 24 24">
                    @switch (option.value) {
                      @case ('customer') { <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /> }
                      @case ('company') { <rect width="16" height="20" x="4" y="2" rx="2" /><path d="M9 22v-4h6v4" /><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" /> }
                      @default { <rect width="20" height="14" x="2" y="7" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /> }
                    }
                  </svg>
                </span>
                <span class="type-text"><strong>{{ option.title }}</strong><small>{{ option.description }}</small></span>
                <span class="type-check" aria-hidden="true"><svg class="icon small" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg></span>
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
            <button type="button" class="secondary back" [disabled]="isBusy()" (click)="goBack()">Back</button>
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
  `,
  styleUrl: '../../auth-shared.scss',
  styles: `
    .steps { display: flex; gap: var(--space-2); margin: 0 0 var(--space-4); padding: 0; list-style: none; }
    .steps li { flex: 1; block-size: 0.35rem; border-radius: 999px; background: var(--c-border); transition: background var(--speed) var(--ease); }
    .steps li.done, .steps li.current { background: var(--c-accent); }
    .steps li.current { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c-accent) 25%, transparent); }

    fieldset { border: 0; padding: 0; margin: 0 0 var(--space-3); display: grid; gap: var(--space-2); min-inline-size: 0; }
    legend { padding: 0; margin-block-end: var(--space-2); font-weight: 600; }
    .type { position: relative; display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--c-border); border-radius: 0.9rem; cursor: pointer; background: var(--c-surface); transition: border-color var(--speed) var(--ease), background var(--speed) var(--ease), box-shadow var(--speed) var(--ease); }
    .type:hover { border-color: color-mix(in srgb, var(--c-accent) 55%, var(--c-border)); }
    .type.selected { border-color: var(--c-accent); background: var(--c-accent-soft); box-shadow: 0 0 0 1px var(--c-accent); }
    .type:has(input:focus-visible) { outline: 3px solid color-mix(in srgb, var(--c-accent) 55%, transparent); outline-offset: 2px; }
    /* The real radio button stays for keyboards and screen readers; the card shows the selection instead. */
    .type input { position: absolute; opacity: 0; inline-size: 1px; block-size: 1px; }
    .type-icon { display: grid; place-items: center; flex: none; inline-size: 2.75rem; block-size: 2.75rem; border-radius: 0.75rem; color: var(--c-accent); background: var(--c-accent-soft); }
    .type.selected .type-icon { color: var(--c-on-accent); background: var(--c-accent); }
    .type-text { display: grid; gap: 0.15rem; flex: 1; min-inline-size: 0; }
    .type-text small { color: var(--c-muted); line-height: 1.4; }
    .type-check { display: grid; place-items: center; flex: none; inline-size: 1.5rem; block-size: 1.5rem; border: 1px solid var(--c-border); border-radius: 50%; color: transparent; }
    .type.selected .type-check { color: var(--c-on-accent); background: var(--c-accent); border-color: var(--c-accent); }

    .buttons { display: flex; gap: var(--space-2); margin-block-start: var(--space-4); }
    .buttons button { flex: 1; }
    .buttons .back { flex: 0 0 auto; inline-size: auto; }

    .meter { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-1); margin: 0 0 var(--space-1); }
    .meter span { block-size: 0.3rem; border-radius: 999px; background: var(--c-border); }
    .meter[data-strength='weak'] span:nth-child(1) { background: var(--c-danger); }
    .meter[data-strength='medium'] span:nth-child(-n + 2) { background: var(--c-warning); }
    .meter[data-strength='strong'] span { background: var(--c-success); }
    .strength { margin: 0 0 var(--space-3); color: var(--c-muted); font-size: 0.9rem; }
    .strength[data-strength='weak'] { color: var(--c-danger); }
    .strength[data-strength='strong'] { color: var(--c-success); }

    .message { text-align: center; color: var(--c-muted); }
    .button-link { display: flex; align-items: center; justify-content: center; min-block-size: 2.9rem; margin-block-start: var(--space-3); border-radius: 0.75rem; color: var(--c-on-accent); font-weight: 600; text-decoration: none; background: linear-gradient(135deg, var(--c-accent), color-mix(in srgb, var(--c-accent) 60%, #9b6bff)); }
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
  /** True after a customer signed up on a device that can do fingerprint / Face ID or face unlock: we offer to enable it. */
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

    if (this.needsCompany()) {
      this.registeredCompany.set(true); // they are signed out until an admin approves them
      return;
    }
    if (this.auth.passkeySupported() || this.auth.faceSupported()) {
      this.isOfferingBiometrics.set(true); // customers are already logged in: offer the sensor / camera before they leave
      return;
    }
    await this.router.navigateByUrl('/');
  }

  protected async onOfferFinished(): Promise<void> {
    await this.router.navigateByUrl('/');
  }
}
