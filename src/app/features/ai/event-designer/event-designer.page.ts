// Module #1   |   Owner: Eyad   |   URL: /ai/event-designer[?event=<id>]
// A 3-step wizard. The AI names what the event needs; real products, prices and totals are found and calculated in code.
// Nothing goes to the cart or to the event until the user confirms.
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway, prepareImage } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { ConfirmDialogComponent, PageHeaderComponent } from '@shared/ui';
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
  imports: [ConfirmDialogComponent, PageHeaderComponent, DesignWizardComponent, DesignResultComponent],
  template: `
    <section class="page">
      <app-page-header title="AI Event Designer" subtitle="Tell us about your event and get a layout with real products." />

      @if (isLoadingEvents()) { <p role="status">Loading your events…</p> }
      @if (eventsError()) {
        <p class="problem" role="alert">{{ eventsError() }} <button type="button" class="link" (click)="loadEvents()">Try again</button></p>
      }

      <app-design-wizard [events]="events()" [preselectedEventId]="linkedEventId" [isBusy]="isDesigning()" (submitted)="design($event)" />

      @if (isDesigning()) { <p role="status">The AI is designing your layout…</p> }
      @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }
      @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }
      @if (doneMessage()) { <p class="saved" role="status">{{ doneMessage() }}</p> }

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
              Event for the requirements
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
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .event-choice { display: grid; gap: var(--space-1); margin-block-start: var(--space-3); max-inline-size: 22rem; font-weight: 600; }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
    .link { background: none; border: 0; color: var(--c-accent); text-decoration: underline; cursor: pointer; padding: 0; }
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
