// Module #14   |   Owner: Alaa   |   URL: /ai/customer-support
// A chat that answers from the FAQ and from the customer's own order, rental and booking statuses.
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiChatBoxComponent, AiError, AiGateway, type ChatMessage } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { SiteContentRepository } from '@data/repositories/site-content.repository';
import { DataStateComponent, PageHeaderComponent } from '@shared/ui';
import { cleanLink, faqEntries, statusLines, type AppRoute, type FaqEntry, type StatusLine } from './customer-support.logic';
import { customerSupportPrompt } from './customer-support.prompt';

const GREETING = 'Hello! Ask me about buying, renting, booking, cancelling, delivery or the status of your order.';
const CONTEXT_WARNING = 'We could not load the help texts. I can still try to answer, but my answers may be less exact.';

@Component({
  selector: 'app-customer-support-page',
  imports: [RouterLink, AiChatBoxComponent, DataStateComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="AI customer support" subtitle="Quick answers about your orders, rentals and bookings." />

      <app-data-state [loading]="isLoading()">
        <p class="muted">AI suggestion — check before you rely on it. I cannot promise refunds or changes.</p>
        @if (contextWarning()) { <p class="problem" role="status">{{ contextWarning() }}</p> }

        <app-ai-chat-box [messages]="messages()" [busy]="isAsking()" [error]="chatError()" placeholder="Where is my order?" (sendMessage)="ask($event)" />

        @if (suggestedLink(); as link) {
          <p><a class="button" [routerLink]="link.route">{{ link.label }}</a></p>
        }
        <p><a routerLink="/contact">Talk to a human</a></p>
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .muted { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
    .button { display: inline-block; padding: var(--space-1) var(--space-3); border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); text-decoration: none; }
  `,
})
export class CustomerSupportPage {
  private readonly ai = inject(AiGateway);
  private readonly auth = inject(AuthService);
  private readonly siteContentRepository = inject(SiteContentRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);

  readonly messages = signal<ChatMessage[]>([{ role: 'assistant', text: GREETING }]);
  readonly isLoading = signal(true);
  readonly isAsking = signal(false);
  readonly chatError = signal('');
  readonly contextWarning = signal<string | null>(null);
  readonly suggestedLink = signal<AppRoute | null>(null);

  private faq: FaqEntry[] = [];
  private statuses: StatusLine[] = [];

  constructor() {
    void this.loadContext();
  }

  async loadContext(): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.auth.whenReady();
      this.faq = faqEntries((await firstValueFrom(this.siteContentRepository.list({ kind: 'faq' }))) ?? []);
      const userId = this.auth.profile()?.id;
      if (userId) {
        const [orders, rentals, bookings] = await Promise.all([
          firstValueFrom(this.ordersRepository.list({ userId })),
          firstValueFrom(this.rentalsRepository.list({ userId })),
          firstValueFrom(this.bookingsRepository.list({ userId })),
        ]);
        this.statuses = statusLines(orders ?? [], rentals ?? [], bookings ?? []);
      }
    } catch {
      this.contextWarning.set(CONTEXT_WARNING);
    } finally {
      this.isLoading.set(false);
    }
  }

  async ask(question: string): Promise<void> {
    const history = this.messages().slice(1); // the greeting is not part of the conversation
    this.messages.update((list) => [...list, { role: 'user', text: question }]);
    this.chatError.set('');
    this.suggestedLink.set(null);
    this.isAsking.set(true);
    try {
      const result = await this.ai.runJson(customerSupportPrompt, { question, history, faq: this.faq, statuses: this.statuses });
      this.messages.update((list) => [...list, { role: 'assistant', text: result.data.answer }]);
      this.suggestedLink.set(cleanLink(result.data.link, this.statuses));
    } catch (error) {
      this.chatError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again or contact us.');
    } finally {
      this.isAsking.set(false);
    }
  }
}
