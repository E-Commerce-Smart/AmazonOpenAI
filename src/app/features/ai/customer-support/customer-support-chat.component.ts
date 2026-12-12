// Module #14   |   Owner: Alaa
// The customer support chat as a floating bubble in the corner of the screen. Click the bubble to open the chat window.
// It answers from the FAQ and from the customer's own order, rental and booking statuses.
import { Component, ElementRef, inject, input, signal, viewChild, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway, type ChatMessage } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { SiteContentRepository } from '@data/repositories/site-content.repository';
import { cleanLink, faqEntries, statusLines, type AppRoute, type FaqEntry, type StatusLine } from './customer-support.logic';
import { customerSupportPrompt } from './customer-support.prompt';

const GREETING = 'Hello! Ask me about buying, renting, booking, cancelling, delivery or the status of your order.';
const CONTEXT_WARNING = 'We could not load the help texts. I can still try to answer, but my answers may be less exact.';
const MAX_QUESTION_LENGTH = 500;

@Component({
  selector: 'app-customer-support-chat',
  imports: [RouterLink],
  template: `
    @if (isOpen()) {
      <section class="chat" role="dialog" aria-label="Customer support chat">
        <header class="chat-head">
          <div>
            <strong>Customer support</strong>
            <span>AI assistant</span>
          </div>
          <button type="button" class="icon" aria-label="Close the chat" (click)="close()">×</button>
        </header>

        <div class="chat-body" #body role="log" aria-live="polite">
          <p class="note">AI suggestion — check before you rely on it. I cannot promise refunds or changes.</p>
          @if (contextWarning()) { <p class="problem" role="status">{{ contextWarning() }}</p> }

          @for (message of messages(); track $index) {
            <p class="bubble" [class.mine]="message.role === 'user'">
              <span class="visually-hidden">{{ message.role === 'user' ? 'You' : 'AI' }}: </span>{{ message.text }}
            </p>
          }
          @if (isAsking()) { <p class="bubble typing" role="status">The AI is thinking…</p> }
          @if (chatError()) { <p class="problem" role="alert">{{ chatError() }}</p> }
          @if (suggestedLink(); as link) {
            <a class="button" [routerLink]="link.route">{{ link.label }}</a>
          }
        </div>

        <footer class="chat-foot">
          <a class="human" routerLink="/contact">Talk to a human</a>
          <form (submit)="send($event, box)">
            <input #box type="text" aria-label="Your message" placeholder="Where is my order?" autocomplete="off" [attr.maxlength]="maxQuestionLength" />
            <button type="submit" class="send" [disabled]="isAsking()">Send</button>
          </form>
        </footer>
      </section>
    }

    <button type="button" class="launcher" [attr.aria-expanded]="isOpen()" [attr.aria-label]="isOpen() ? 'Close customer support chat' : 'Open customer support chat'" (click)="toggle()">
      @if (isOpen()) {
        <span aria-hidden="true">×</span>
      } @else {
        <svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.4-.7L3 21l1.8-4.9A8.4 8.4 0 1 1 21 11.5z" />
        </svg>
      }
    </button>
  `,
  styles: `
    :host { position: fixed; inset-block-end: var(--space-4); inset-inline-end: var(--space-4); z-index: 900; display: flex; flex-direction: column; align-items: flex-end; gap: var(--space-3); }

    /* The round bubble in the corner */
    .launcher { inline-size: 3.5rem; block-size: 3.5rem; padding: 0; border-radius: 50%; display: grid; place-items: center; font-size: var(--fs-2xl); line-height: 1; background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; box-shadow: var(--shadow); }

    /* The chat window */
    .chat { inline-size: min(24rem, calc(100vw - 2rem)); block-size: min(32rem, 70vh); display: flex; flex-direction: column; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); overflow: hidden; animation: chat-in var(--speed) var(--ease) backwards; }
    @keyframes chat-in { from { opacity: 0; transform: translateY(12px) scale(0.98); } }
    .chat-head { display: flex; justify-content: space-between; align-items: center; padding: var(--space-3); background: var(--c-accent); color: var(--c-on-accent); }
    .chat-head div { display: flex; flex-direction: column; line-height: 1.3; }
    .chat-head span { font-size: var(--fs-sm); opacity: 0.85; }
    .icon { padding: 0 0.6rem; font-size: var(--fs-xl); line-height: 1.3; background: transparent; color: inherit; border-color: transparent; }

    .chat-body { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-3); }
    .note { margin: 0; color: var(--c-muted); font-size: var(--fs-sm); text-align: center; }
    .bubble { margin: 0; max-inline-size: 85%; padding: var(--space-2) var(--space-3); border-radius: var(--radius-lg); border-end-start-radius: 0.25rem; background: var(--c-accent-soft); white-space: pre-wrap; overflow-wrap: anywhere; }
    .bubble.mine { align-self: flex-end; border-end-start-radius: 1rem; border-end-end-radius: 0.25rem; background: var(--c-accent); color: var(--c-on-accent); }
    .typing { color: var(--c-muted); font-style: italic; }
    .problem { margin: 0; color: var(--c-danger); font-size: var(--fs-md); }
    .button { align-self: flex-start; padding: 0.4rem 1rem; border-radius: var(--radius-pill); font-weight: 600; background: var(--c-accent); color: var(--c-on-accent); text-decoration: none; }

    .chat-foot { padding: var(--space-2) var(--space-3) var(--space-3); border-block-start: 1px solid var(--c-border); display: grid; gap: var(--space-2); }
    .human { font-size: var(--fs-sm); }
    form { display: flex; gap: var(--space-2); }
    input { flex: 1; min-inline-size: 0; border-radius: var(--radius-pill); padding-inline: 1rem; }
    .send { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; border-radius: var(--radius-pill); font-weight: 600; }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
  `,
})
export class CustomerSupportChatComponent implements OnInit {
  private readonly ai = inject(AiGateway);
  private readonly auth = inject(AuthService);
  private readonly siteContentRepository = inject(SiteContentRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);

  /** Open the chat window as soon as the page shows (used by the support page itself). */
  readonly startOpen = input(false);
  readonly maxQuestionLength = MAX_QUESTION_LENGTH;

  readonly isOpen = signal(false);
  readonly messages = signal<ChatMessage[]>([{ role: 'assistant', text: GREETING }]);
  readonly isAsking = signal(false);
  readonly chatError = signal('');
  readonly contextWarning = signal<string | null>(null);
  readonly suggestedLink = signal<AppRoute | null>(null);

  private readonly body = viewChild<ElementRef<HTMLElement>>('body');
  private readonly contextLoaded: Promise<void>;
  private faq: FaqEntry[] = [];
  private statuses: StatusLine[] = [];

  constructor() {
    this.contextLoaded = this.loadContext();
  }

  ngOnInit(): void {
    if (this.startOpen()) this.isOpen.set(true);
  }

  toggle(): void {
    this.isOpen.update((open) => !open);
    this.scrollToBottom();
  }

  close(): void {
    this.isOpen.set(false);
  }

  send(event: Event, box: HTMLInputElement): void {
    event.preventDefault();
    const question = box.value.trim();
    if (question.length === 0 || this.isAsking()) return;
    box.value = '';
    void this.ask(question);
  }

  async ask(question: string): Promise<void> {
    await this.contextLoaded; // so the first answer already knows the FAQ and the statuses
    const history = this.messages().slice(1); // the greeting is not part of the conversation
    this.messages.update((list) => [...list, { role: 'user', text: question }]);
    this.chatError.set('');
    this.suggestedLink.set(null);
    this.isAsking.set(true);
    this.scrollToBottom();
    try {
      const result = await this.ai.runJson(customerSupportPrompt, { question, history, faq: this.faq, statuses: this.statuses });
      this.messages.update((list) => [...list, { role: 'assistant', text: result.data.answer }]);
      this.suggestedLink.set(cleanLink(result.data.link, this.statuses));
    } catch (error) {
      this.chatError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again or contact us.');
    } finally {
      this.isAsking.set(false);
      this.scrollToBottom();
    }
  }

  private async loadContext(): Promise<void> {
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
    }
  }

  // Wait one tick so the new message is in the page, then show the end of the conversation.
  private scrollToBottom(): void {
    setTimeout(() => {
      const element = this.body()?.nativeElement;
      if (element) element.scrollTop = element.scrollHeight;
    });
  }
}
