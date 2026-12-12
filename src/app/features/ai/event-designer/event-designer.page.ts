// Module #1   |   Owner: Eyad   |   URL: /ai/event-designer[?event=<id>]
// A 3-step wizard. The AI names what the event needs; real products, prices and totals are found and calculated in code.
// Nothing goes to the cart or to the event until the user confirms.
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway, prepareImage } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { ConfirmDialogComponent } from '@shared/ui';
import { DesignResultComponent, type ModeChange } from './components/design-result.component';
import { DesignWizardComponent, type DesignRequest } from './components/design-wizard.component';
import { eventDays, pricedItems, withMode, type DesignZone } from './event-designer.logic';
import { eventDesignerPrompt } from './event-designer.prompt';
import { EventDesignerService } from './event-designer.service';

const EVENTS_ERROR = 'We could not load your events. You can still design a layout, but you cannot add it to an event yet.';
const PHOTO_ERROR = 'We could not read this picture. Try another one, or type the area instead.';
const ACTION_ERROR = 'We could not do that. Please try again.';
const CURRENCY = 'JOD';

type PendingAction = 'cart' | 'requirements' | null;

@Component({
  selector: 'app-event-designer-page',
  imports: [ConfirmDialogComponent, DesignWizardComponent, DesignResultComponent],
  template: `
    <section class="page">
      <header class="hero">
        <span class="badge">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9l-5.6 1.9L12 16.5l-1.9-5.6L4.5 9l5.6-1.4L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z" fill="currentColor" /></svg>
          AI powered
        </span>
        <h1>AI Event Designer</h1>
        <p class="lead">Tell us about your event and get a layout with real products.</p>
        <ul class="perks">
          <li>Real products and prices</li>
          <li>Buy or rent</li>
          <li>Nothing is added until you confirm</li>
        </ul>
      </header>

      @if (isLoadingEvents()) { <p class="banner" role="status">Loading your events…</p> }
      @if (eventsError()) {
        <p class="banner problem" role="alert">{{ eventsError() }} <button type="button" class="link" (click)="loadEvents()">Try again</button></p>
      }

      <app-design-wizard [events]="events()" [preselectedEventId]="linkedEventId" [isBusy]="isDesigning()" (submitted)="design($event)" />

      @if (isDesigning()) { <p class="banner working" role="status"><span class="spinner" aria-hidden="true"></span>The AI is designing your layout…</p> }
      @if (aiError()) { <p class="banner problem" role="alert">{{ aiError() }}</p> }
      @if (actionError()) { <p class="banner problem" role="alert">{{ actionError() }}</p> }
      @if (doneMessage()) { <p class="banner saved" role="status">{{ doneMessage() }}</p> }

      @if (request(); as lastRequest) {
        @if (zones().length > 0) {
          <app-design-result
            [zones]="zones()"
            [days]="days()"
            [budget]="lastRequest.budget"
            [canAddToRequirements]="events().length > 0"
            [isBusy]="isDesigning() || isWorking()"
            (modeChanged)="onModeChange($event)"
            (addToCartClicked)="pendingAction.set('cart')"
            (addToRequirementsClicked)="pendingAction.set('requirements')"
            (regenerateClicked)="design(lastRequest)"
          />

          @if (events().length > 0) {
            <label class="event-choice">
              <span>Event for the requirements</span>
              <select [value]="requirementEventId()" (change)="onRequirementEventChange($event)">
                <option value="">Choose an event…</option>
                @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
              </select>
            </label>
          }
        }
      }

      <app-confirm-dialog
        [open]="pendingAction() !== null"
        [title]="confirmTitle()"
        [message]="confirmMessage()"
        confirmLabel="Yes, add"
        cancelLabel="Cancel"
        (confirmed)="onConfirm()"
        (cancelled)="pendingAction.set(null)"
      />
    </section>
  `,
  styles: `
    :host { display: block; }
    .page { max-width: 52rem; margin: var(--space-4) auto var(--space-5); padding-inline: var(--space-3); }
    /* The top banner is always dark plum with gold, in light and in dark mode. */
    .hero {
      position: relative; overflow: hidden; margin-block-end: var(--space-4); padding: var(--space-5) var(--space-4);
      border-radius: var(--radius-lg); color: #fff8f0; box-shadow: var(--shadow);
      background: radial-gradient(circle at 90% 0%, rgb(244 190 130 / .35), transparent 55%), linear-gradient(135deg, #3a2230, #60344e);
    }
    .badge {
      display: inline-flex; align-items: center; gap: var(--space-1); padding: .25rem .7rem; border-radius: var(--radius-pill);
      background: rgb(244 190 130 / .18); color: var(--c-gold); font-size: var(--fs-xs); font-weight: 700; letter-spacing: .04em; text-transform: uppercase;
    }
    h1 { margin: var(--space-3) 0 var(--space-1); font-family: var(--font-heading); font-size: clamp(1.7rem, 4vw, 2.3rem); color: #fff8f0; }
    .lead { margin: 0; max-inline-size: 36rem; color: #ead9e1; font-size: var(--fs-lg); }
    .perks { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-3) 0 0; padding: 0; list-style: none; }
    .perks li { padding: .3rem .8rem; border: 1px solid rgb(244 190 130 / .4); border-radius: var(--radius-pill); font-size: var(--fs-sm); color: #ffe7cc; }
    .banner { display: flex; align-items: center; gap: var(--space-2); margin: var(--space-3) 0 0; padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-surface-2); color: var(--c-text); }
    .banner.problem { background: color-mix(in srgb, var(--c-danger) 12%, var(--c-surface)); color: var(--c-danger); }
    .banner.saved { background: color-mix(in srgb, var(--c-success) 14%, var(--c-surface)); color: var(--c-success); font-weight: 600; }
    .spinner { inline-size: 1rem; block-size: 1rem; border: 2px solid var(--c-accent-tint); border-top-color: var(--c-accent); border-radius: 50%; animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .event-choice { display: grid; gap: var(--space-1); margin-block-start: var(--space-3); max-inline-size: 22rem; font-weight: 600; font-size: var(--fs-md); }
    .link { background: none; border: 0; box-shadow: none; padding: 0; color: var(--c-accent); text-decoration: underline; cursor: pointer; }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
  `,
})
export class EventDesignerPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly designer = inject(EventDesignerService);

  /** Other pages link here with ?event=<id>. */
  readonly linkedEventId = this.route.snapshot.queryParamMap.get('event') ?? '';

  readonly events = signal<EventPlan[]>([]);
  readonly isLoadingEvents = signal(true);
  readonly eventsError = signal('');

  readonly request = signal<DesignRequest | null>(null);
  readonly zones = signal<DesignZone[]>([]);
  readonly days = computed(() => {
    const lastRequest = this.request();
    return lastRequest ? eventDays(lastRequest.startDate, lastRequest.endDate) : 1;
  });
  readonly isDesigning = signal(false);
  readonly aiError = signal('');

  readonly pendingAction = signal<PendingAction>(null);
  readonly requirementEventId = signal('');
  readonly isWorking = signal(false);
  readonly actionError = signal('');
  readonly doneMessage = signal('');

  readonly confirmTitle = computed(() => (this.pendingAction() === 'cart' ? 'Add everything to your cart?' : 'Add to the event requirements?'));
  readonly confirmMessage = computed(() => {
    const count = pricedItems(this.zones()).length;
    if (this.pendingAction() === 'cart') return `${count} item(s) will be added to your cart. You pay in the normal checkout.`;
    const eventName = this.events().find((event) => event.id === this.requirementEventId())?.name;
    return eventName ? `${count} line(s) will be added to the checklist of "${eventName}".` : 'Choose an event first.';
  });

  constructor() {
    void this.loadEvents();
  }

  async loadEvents(): Promise<void> {
    this.isLoadingEvents.set(true);
    this.eventsError.set('');
    try {
      const userId = this.auth.profile()?.id;
      this.events.set(userId ? await this.designer.loadEvents(userId) : []);
      if (this.events().some((event) => event.id === this.linkedEventId)) this.requirementEventId.set(this.linkedEventId);
    } catch {
      this.eventsError.set(EVENTS_ERROR);
    } finally {
      this.isLoadingEvents.set(false);
    }
  }

  async design(designRequest: DesignRequest): Promise<void> {
    if (this.isDesigning()) return;
    this.isDesigning.set(true);
    this.aiError.set('');
    this.actionError.set('');
    this.doneMessage.set('');
    try {
      const photo = designRequest.photo ? await this.readPhoto(designRequest.photo) : null;
      if (designRequest.photo && photo === null) {
        this.aiError.set(PHOTO_ERROR);
        return;
      }
      const input = {
        eventType: designRequest.eventType,
        attendees: designRequest.attendees,
        areaSquareMeters: designRequest.areaSquareMeters,
        hasPhoto: photo !== null,
        style: designRequest.style,
        budget: designRequest.budget,
        currency: CURRENCY,
      };
      const answer = await this.gateway.runJson(eventDesignerPrompt, input, photo ? [photo] : undefined);
      this.zones.set(await this.designer.matchProducts(answer.data.zones));
      this.request.set(designRequest);
      if (designRequest.eventId) this.requirementEventId.set(designRequest.eventId);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isDesigning.set(false);
    }
  }

  /** The picture as a small data URL, or null when the browser cannot read it. */
  private async readPhoto(file: File): Promise<string | null> {
    try {
      return await prepareImage(file);
    } catch {
      return null;
    }
  }

  onModeChange(change: ModeChange): void {
    this.zones.update((zones) => withMode(zones, change.itemKey, change.mode));
  }

  onRequirementEventChange(changeEvent: Event): void {
    this.requirementEventId.set((changeEvent.target as HTMLSelectElement).value);
  }

  async onConfirm(): Promise<void> {
    const action = this.pendingAction();
    this.pendingAction.set(null);
    const lastRequest = this.request();
    const userId = this.auth.profile()?.id;
    if (!action || !lastRequest || this.isWorking()) return;
    if (action === 'requirements' && !this.requirementEventId()) {
      this.actionError.set('Choose an event first.');
      return;
    }

    this.isWorking.set(true);
    this.actionError.set('');
    this.doneMessage.set('');
    try {
      if (action === 'cart') await this.addToCart(userId, lastRequest);
      else await this.addToRequirements();
    } catch {
      this.actionError.set(ACTION_ERROR);
    } finally {
      this.isWorking.set(false);
    }
  }

  private async addToCart(userId: string | undefined, lastRequest: DesignRequest): Promise<void> {
    if (!userId) throw new Error('not logged in');
    const count = await this.designer.addToCart(userId, this.zones(), lastRequest.startDate, lastRequest.endDate);
    this.doneMessage.set(`${count} item(s) added to your cart.`);
  }

  private async addToRequirements(): Promise<void> {
    const count = await this.designer.addToRequirements(this.requirementEventId(), this.zones(), this.days());
    this.doneMessage.set(`${count} line(s) added to the event requirements.`);
  }
}
