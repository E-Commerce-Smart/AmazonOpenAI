import { Component, inject, signal, computed } from '@angular/core';

import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { I18nService } from '@core/i18n/i18n.service';
import { SiteContentRepository } from '@data/repositories/site-content.repository';
import { ContactMessagesRepository } from '@data/repositories/contact-messages.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, DataStateComponent, AiSlot],
  templateUrl: './contact.page.html',
  styleUrl: './contact.page.scss',
})
export class ContactPage {
  readonly i18n = inject(I18nService);
  private readonly messages = inject(ContactMessagesRepository);
  readonly pending = signal(false);
  readonly status = signal('');
  readonly failed = signal(false);
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
    subject: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)],
    }),
    message: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(10), Validators.maxLength(2000)],
    }),
  });
  private readonly contentRepository = inject(SiteContentRepository);
  readonly content = signal<Awaited<ReturnType<typeof this.loadcontent>>>([]);
  readonly contentState = signal({ loading: true, error: '' });
  private async loadcontent() {
    const rows = await firstValueFrom(this.contentRepository.list());
    return rows.filter((row) => row.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  }
  async refreshcontent() {
    this.contentState.set({ loading: true, error: '' });
    try {
      this.content.set(await this.loadcontent());
      this.contentState.set({ loading: false, error: '' });
    } catch {
      this.contentState.set({ loading: false, error: 'Unable to load content. Please try again.' });
    }
  }
  readonly faqs = computed(() =>
    this.content().filter((row) => row.kind === 'faq' && row.locale === this.i18n.language()),
  );
  readonly contacts = computed(() =>
    this.content().filter(
      (row) =>
        row.kind === 'page' && row.key.startsWith('contact') && row.locale === this.i18n.language(),
    ),
  );
  constructor() {
    void this.refreshcontent();
  }
  async send() {
    this.form.markAllAsTouched();
    if (
      this.form.invalid ||
      this.pending() ||
      this.form.controls.message.value.trim().length < 10
    ) {
      this.status.set('Check the form fields and enter at least 10 characters in your message.');
      this.failed.set(true);
      return;
    }
    this.pending.set(true);
    this.failed.set(false);
    this.status.set('');
    try {
      const { name, email, subject, message } = this.form.getRawValue();
      await firstValueFrom(
        this.messages.create({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
          status: 'new',
        }),
      );
      this.form.reset();
      this.status.set('Your message was sent.');
    } catch {
      this.failed.set(true);
      this.status.set('Your message could not be sent. Try again.');
    } finally {
      this.pending.set(false);
    }
  }
}
