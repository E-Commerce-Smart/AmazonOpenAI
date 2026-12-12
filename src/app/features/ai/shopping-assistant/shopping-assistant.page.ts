// Module #6   |   Owner: Wadea   |   URL: /ai/shopping-assistant[?event=<id>&product=<id>]
// Chat: the customer says what they need, the shop catalog gives REAL products, the customer adds them to the cart
// or to an event checklist. The assistant stops before the payment.
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AiChatBoxComponent, AiError, AiGateway, type ChatMessage } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { ConfirmDialogComponent, PageHeaderComponent } from '@shared/ui';
import { canBuy, canRent, QUICK_REPLIES, type ShoppingCard } from './shopping-assistant.logic';
import { shoppingAssistantPrompt } from './shopping-assistant.prompt';
import { ShoppingAssistantService } from './shopping-assistant.service';

const WELCOME = 'Hi! Tell me what you need for your event, for example: "chairs and sound for 100 people".';
const NO_RESULTS = 'I could not find a matching item in the catalog. Try other words.';
const GENERAL_ERROR = 'Something went wrong. Please try again.';
const SAVE_ERROR = 'We could not save that. Please try again.';

type PendingKind = 'cart' | 'requirement';

interface PendingAction {
  kind: PendingKind;
  card: ShoppingCard;
}

@Component({
  selector: 'app-shopping-assistant-page',
  imports: [AiChatBoxComponent, ConfirmDialogComponent, PageHeaderComponent, RouterLink],
  template: `
    <section class="page">
      <app-page-header title="AI Shopping Assistant" subtitle="Tell me what you need. I only show items that really exist in the shop." />

      <app-ai-chat-box
        [messages]="messages()"
        [busy]="isBusy()"
        [error]="error()"
        placeholder="e.g. 100 chairs and a speaker for Friday"
        (sendMessage)="ask($event)"
      />

      @if (messages().length > 1) {
        <p class="quick" aria-label="Refine your search">
          @for (reply of quickReplies; track reply) {
            <button type="button" [disabled]="isBusy()" (click)="ask(reply)">{{ reply }}</button>
          }
        </p>
      }

      @if (events().length > 0) {
        <label class="event">
          Add to the checklist of
          <select [value]="selectedEventId()" (change)="selectedEventId.set(eventSelect.value)" #eventSelect>
            <option value="">Choose an event…</option>
            @for (event of events(); track event.id) {
              <option [value]="event.id" [selected]="event.id === selectedEventId()">{{ event.name }}</option>
            }
          </select>
        </label>
      }

      @if (notice()) { <p class="ok" role="status">{{ notice() }} @if (noticeIsAboutCart()) { <a routerLink="/shop/cart">Open cart</a> }</p> }

      @for (card of cards(); track card.type + card.id) {
        <article class="card">
          <div>
            <h3>{{ card.name }}</h3>
            <p class="small">{{ card.type }}@if (card.priceText) { · {{ card.priceText }} }</p>
          </div>
          <div class="actions">
            @if (card.type === 'service') {
              <a [routerLink]="['/services', card.id]">View service</a>
            } @else if (card.product; as product) {
              @if (canBuy(product)) {
                <button type="button" (click)="askToConfirm('cart', card)">Add to cart</button>
              }
              @if (canRent(product)) {
                <a [routerLink]="['/rentals/details', card.id]">Rent (choose dates)</a>
              }
              <button type="button" [disabled]="!selectedEventId()" (click)="askToConfirm('requirement', card)">Add to event requirements</button>
            }
          </div>
          @if (card.alternatives?.length) {
            <p class="alternatives small">
              Other options:
              @for (other of card.alternatives; track other.id) {
                <a [routerLink]="['/products', other.id]">{{ other.name }} · {{ other.priceText }}</a>
              }
            </p>
          }
        </article>
      }
      <p class="small">AI suggestion — check before you rely on it. You pay only in the normal checkout.</p>

      <app-confirm-dialog
        [open]="!!pending()"
        [title]="pending()?.kind === 'cart' ? 'Add to your cart?' : 'Add to the event checklist?'"
        [message]="pendingMessage()"
        confirmLabel="Yes, add it"
        cancelLabel="No"
        (confirmed)="confirmPending()"
        (cancelled)="pending.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .quick { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .event { display: block; margin-block: var(--space-3); }
    .card { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--space-3); align-items: center; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-3); margin-block-end: var(--space-2); }
    .alternatives { flex-basis: 100%; margin: 0; display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .card h3 { margin: 0 0 var(--space-1); font-size: var(--fs-lg); }
    .card p { margin: 0; }
    .actions { display: grid; gap: var(--space-2); justify-items: end; }
    .small { color: var(--c-muted); font-size: var(--fs-md); }
    .ok { color: var(--c-success); }
  `,
})
export class ShoppingAssistantPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly assistant = inject(ShoppingAssistantService);

  readonly quickReplies = QUICK_REPLIES;
  // The template calls these plain functions directly.
  readonly canBuy = canBuy;
  readonly canRent = canRent;

  readonly messages = signal<ChatMessage[]>([{ role: 'assistant', text: WELCOME }]);
  readonly cards = signal<ShoppingCard[]>([]);
  readonly events = signal<EventPlan[]>([]);
  readonly selectedEventId = signal(this.route.snapshot.queryParamMap.get('event') ?? '');
  readonly isBusy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly noticeIsAboutCart = signal(false);
  readonly pending = signal<PendingAction | null>(null);

  /** What the customer is looking at (from ?product=). It helps the AI understand short messages. */
  private context = '';
  /** How many units the customer asked for in the last message. */
  private askedQuantity = 0;

  readonly pendingMessage = computed(() => {
    const action = this.pending();
    if (!action) return '';
    return action.kind === 'cart'
      ? `${action.card.name} will be put in your cart. You still pay in the normal checkout.`
      : `${action.card.name} will be added to the checklist of your event.`;
  });

  constructor() {
    void this.loadStartData();
  }

  private async loadStartData(): Promise<void> {
    const productId = this.route.snapshot.queryParamMap.get('product');
    if (productId) this.context = (await this.assistant.loadProduct(productId))?.name ?? '';
    try {
      await this.auth.whenReady();
      this.events.set(await this.assistant.loadEvents(this.auth.profile()?.id ?? ''));
    } catch {
      this.events.set([]); // without events the customer can still use the cart
    }
  }

  async ask(text: string): Promise<void> {
    this.error.set('');
    this.notice.set('');
    const history = this.messages().slice(1); // the welcome text is not part of the talk
    this.messages.update((all) => [...all, { role: 'user', text }]);
    this.isBusy.set(true);
    try {
      const answer = await this.gateway.runJson(shoppingAssistantPrompt, { message: text, history, context: this.context });
      this.askedQuantity = answer.data.quantity;
      const foundCards = await this.assistant.findCards(answer.data.searchTerms);
      this.cards.set(foundCards);
      const reply = foundCards.length > 0 ? answer.data.reply : NO_RESULTS;
      this.messages.update((all) => [...all, { role: 'assistant', text: reply }]);
    } catch (error) {
      this.error.set(error instanceof AiError ? error.message : GENERAL_ERROR);
    } finally {
      this.isBusy.set(false);
    }
  }

  askToConfirm(kind: PendingKind, card: ShoppingCard): void {
    this.notice.set('');
    this.error.set('');
    this.pending.set({ kind, card });
  }

  /** Saves only after the customer said yes in the dialog. */
  async confirmPending(): Promise<void> {
    const action = this.pending();
    this.pending.set(null);
    const userId = this.auth.profile()?.id;
    const product = action?.card.product;
    if (!action || !product || !userId) return;

    try {
      if (action.kind === 'cart') {
        const quantity = await this.assistant.addToCart(userId, product, this.askedQuantity);
        this.notice.set(`${quantity} × ${product.name} added to your cart.`);
        this.noticeIsAboutCart.set(true);
        return;
      }
      await this.assistant.addToRequirements(this.selectedEventId(), product, this.askedQuantity);
      this.notice.set(`${product.name} added to the event checklist.`);
      this.noticeIsAboutCart.set(false);
    } catch {
      this.error.set(SAVE_ERROR);
    }
  }
}
