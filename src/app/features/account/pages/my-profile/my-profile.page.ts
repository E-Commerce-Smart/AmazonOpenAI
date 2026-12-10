// Page #38   |   Owner: Alaa   |   URL: /account/profile
// Personal info, contact, password, activity summary.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { phone } from '@core/validation/validators';
import type { User } from '@data/models/user.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { ACCOUNT_PAGE_STYLES } from '../../components/account-page.styles';
import { AccountTabsComponent } from '../../components/account-tabs.component';
import {
  AVATAR_URL_PATTERN,
  buildProfileChanges,
  canManageCompany,
  countActivity,
  type ActivityCounts,
} from '../../services/my-profile.logic';

const LOAD_ERROR = 'We could not load your profile. Please try again.';
const SAVE_ERROR = 'We could not save your profile. Please try again.';
const RESET_ERROR = 'We could not send the password e-mail. Please try again.';
const MAX_NAME_LENGTH = 60;

@Component({
  selector: 'app-my-profile-page',
  imports: [ReactiveFormsModule, RouterLink, AccountTabsComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="My profile" subtitle="Your personal information and account activity." />
      <app-account-tabs />

      <app-data-state [loading]="isLoading()" [error]="loadError()" (retry)="load()">
        @if (user(); as currentUser) {
          <form class="panel" [formGroup]="form" (ngSubmit)="save()" novalidate>
            <h2>Personal information</h2>
            <p class="muted">E-mail: {{ currentUser.email }} · Role: {{ currentUser.role }} · Status: {{ currentUser.status }}</p>

            <app-form-field label="Full name" [control]="form.controls.displayName" [required]="true">
              <input type="text" autocomplete="name" [formControl]="form.controls.displayName" />
            </app-form-field>
            <app-form-field label="Phone" [control]="form.controls.phone" hint="Example: +962 79 123 4567">
              <input type="tel" autocomplete="tel" [formControl]="form.controls.phone" />
            </app-form-field>
            <app-form-field label="Avatar link" [control]="form.controls.avatarUrl" hint="A web address that starts with https://">
              <input type="url" [formControl]="form.controls.avatarUrl" />
            </app-form-field>
            <app-form-field label="Language" [control]="form.controls.language">
              <select [formControl]="form.controls.language">
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
            </app-form-field>

            @if (saveMessage()) { <p class="ok" role="status">{{ saveMessage() }}</p> }
            @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
            <button type="submit" class="primary" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save changes' }}</button>
          </form>

          <section class="panel">
            <h2>Password</h2>
            <p class="muted">We send a link to {{ currentUser.email }} so you can choose a new password.</p>
            @if (passwordMessage()) { <p class="ok" role="status">{{ passwordMessage() }}</p> }
            @if (passwordError()) { <p class="problem" role="alert">{{ passwordError() }}</p> }
            <button type="button" class="outline" (click)="sendPasswordEmail()" [disabled]="isSendingPassword()">Send password e-mail</button>
          </section>

          <section class="panel">
            <h2>My activity</h2>
            @if (activity(); as counts) {
              <ul class="counts">
                <li><strong>{{ counts.orders }}</strong> orders</li>
                <li><strong>{{ counts.rentals }}</strong> rentals</li>
                <li><strong>{{ counts.bookings }}</strong> bookings</li>
                <li><strong>{{ counts.events }}</strong> events</li>
              </ul>
            }
            @if (showCompanyLink()) {
              <a class="company-link" routerLink="/seller/profile">Manage my company profile →</a>
            }
          </section>
        }
      </app-data-state>
    </section>
  `,
  styles: [
    ACCOUNT_PAGE_STYLES,
    `
      /* Activity numbers as small stat cards */
      .counts { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: var(--space-3); list-style: none; padding: 0; margin: var(--space-3) 0; }
      .counts li { display: flex; flex-direction: column; padding: var(--space-3); border-radius: 0.8rem; background: var(--c-accent-soft); color: var(--c-muted); text-transform: capitalize; }
      .company-link { font-weight: 600; text-decoration: none; }
      .counts strong { font-size: 2rem; line-height: 1.1; color: var(--c-text); }
    `,
  ],
})
export class MyProfilePage {
  private readonly auth = inject(AuthService);
  private readonly usersRepository = inject(UsersRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly eventsRepository = inject(EventsRepository);

  readonly user = signal<User | null>(null);
  readonly activity = signal<ActivityCounts | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly saveMessage = signal<string | null>(null);
  readonly saveError = signal<string | null>(null);
  readonly isSendingPassword = signal(false);
  readonly passwordMessage = signal<string | null>(null);
  readonly passwordError = signal<string | null>(null);

  readonly showCompanyLink = computed(() => {
    const currentUser = this.user();
    return currentUser !== null && canManageCompany(currentUser);
  });

  readonly form = new FormGroup({
    displayName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(MAX_NAME_LENGTH)],
    }),
    phone: new FormControl('', { nonNullable: true, validators: [phone] }),
    avatarUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(AVATAR_URL_PATTERN)] }),
    language: new FormControl<'en' | 'ar'>('en', { nonNullable: true }),
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const profile = this.auth.profile();
      if (!profile) {
        this.loadError.set('Please log in to see your profile.');
        return;
      }
      this.user.set(profile);
      this.fillForm(profile);
      await this.loadActivity(profile.id);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async save(): Promise<void> {
    const currentUser = this.user();
    if (!currentUser) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.saveMessage.set(null);
    this.saveError.set(null);
    try {
      const changes = buildProfileChanges(currentUser, this.form.getRawValue());
      const updated = await firstValueFrom(this.usersRepository.update(currentUser.id, changes));
      this.user.set({ ...currentUser, ...updated });
      this.saveMessage.set('Your profile was saved.');
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }

  async sendPasswordEmail(): Promise<void> {
    const currentUser = this.user();
    if (!currentUser) return;

    this.isSendingPassword.set(true);
    this.passwordMessage.set(null);
    this.passwordError.set(null);
    try {
      await this.auth.resetPassword(currentUser.email);
      this.passwordMessage.set('Check your inbox for the password link.');
    } catch {
      this.passwordError.set(RESET_ERROR);
    } finally {
      this.isSendingPassword.set(false);
    }
  }

  private fillForm(profile: User): void {
    this.form.setValue({
      displayName: profile.displayName,
      phone: profile.phone ?? '',
      avatarUrl: profile.avatarUrl ?? '',
      language: profile.preferences.language,
    });
  }

  private async loadActivity(userId: string): Promise<void> {
    const [orders, rentals, bookings, events] = await Promise.all([
      firstValueFrom(this.ordersRepository.list({ userId })),
      firstValueFrom(this.rentalsRepository.list({ userId })),
      firstValueFrom(this.bookingsRepository.list({ userId })),
      firstValueFrom(this.eventsRepository.list({ userId })),
    ]);
    this.activity.set(countActivity(orders, rentals, bookings, events));
  }
}
