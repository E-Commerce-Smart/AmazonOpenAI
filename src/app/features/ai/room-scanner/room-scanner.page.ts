// Module #2   |   Owner: Eyad   |   URL: /ai/room-scanner[?event=<id>]
// The user sends 1 to 3 photos of the room. The AI suggests where things go; real products and prices are found and
// calculated in code. Nothing goes to the cart or to the event until the user confirms.
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway, prepareImage } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { ConfirmDialogComponent } from '@shared/ui';
import { PhotoUploaderComponent } from './components/photo-uploader.component';
import { ScanResultComponent } from './components/scan-result.component';
import { foundItems, isBuyable, type ScanResult } from './room-scanner.logic';
import { roomScannerPrompt } from './room-scanner.prompt';
import { RoomScannerService } from './room-scanner.service';

const EVENTS_ERROR = 'We could not load your events. You can still scan a room, but you cannot add the items to an event yet.';
const PHOTO_ERROR = 'We could not read one of the pictures. Try other pictures.';
const ACTION_ERROR = 'We could not do that. Please try again.';

type PendingAction = 'cart' | 'requirements' | null;

@Component({
  selector: 'app-room-scanner-page',
  imports: [ConfirmDialogComponent, PhotoUploaderComponent, ScanResultComponent],
  template: `
    <section class="page">
      <header class="hero">
        <span class="badge">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9l-5.6 1.9L12 16.5l-1.9-5.6L4.5 9l5.6-1.4L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z" fill="currentColor" /></svg>
          AI powered
        </span>
        <h1>AI Room Scanner</h1>
        <p class="lead">Send photos of your hall and get suggested places and products.</p>
        <ul class="perks">
          <li>1 to 3 photos</li>
          <li>Numbered places on your photo</li>
          <li>Nothing is added until you confirm</li>
        </ul>
      </header>

      @if (isLoadingEvents()) { <p class="banner working" role="status"><span class="spinner" aria-hidden="true"></span>Loading your events…</p> }
      @if (eventsError()) {
        <p class="banner problem" role="alert">{{ eventsError() }} <button type="button" class="link" (click)="loadEvents()">Try again</button></p>
      }

      @if (!result()) {
        <form class="card" (submit)="onFormSubmit($event)" novalidate>
          <app-photo-uploader [isBusy]="isScanning()" (photosChosen)="onPhotosChosen($event)" />
          @if (hasTriedWithoutPhotos()) { <p class="problem" role="alert">Choose at least one photo.</p> }
          <button type="submit" class="primary" [disabled]="isScanning()">{{ isScanning() ? 'The AI is looking at your photos…' : 'Scan the room' }}</button>
        </form>
      }

      @if (aiError()) { <p class="banner problem" role="alert">{{ aiError() }}</p> }
      @if (actionError()) { <p class="banner problem" role="alert">{{ actionError() }}</p> }
      @if (doneMessage()) { <p class="banner saved" role="status">{{ doneMessage() }}</p> }

      @if (result(); as scanned) {
        <app-scan-result
          [result]="scanned"
          [canAddToRequirements]="events().length > 0"
          [isBusy]="isWorking()"
          (addToCartClicked)="pendingAction.set('cart')"
          (addToRequirementsClicked)="pendingAction.set('requirements')"
          (retakeClicked)="retake()"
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
    .card { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    .card .primary { justify-self: start; }
    .banner { display: flex; align-items: center; gap: var(--space-2); margin: var(--space-3) 0 0; padding: var(--space-2) var(--space-3); border-radius: var(--radius); border: 1px solid var(--c-border); background: var(--c-surface); }
    .banner.problem { border-color: var(--c-danger); }
    .event-choice { display: grid; gap: var(--space-1); margin-block-start: var(--space-3); max-inline-size: 22rem; font-weight: 600; color: var(--c-heading); }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); border-color: var(--c-success); }
    .link { background: none; border: 0; color: var(--c-accent); text-decoration: underline; cursor: pointer; padding: 0; }
    .spinner { inline-size: 1rem; block-size: 1rem; border: 2px solid var(--c-border); border-top-color: var(--c-accent); border-radius: 50%; animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
  `,
})
export class RoomScannerPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly scanner = inject(RoomScannerService);

  /** Other pages link here with ?event=<id>. */
  readonly linkedEventId = this.route.snapshot.queryParamMap.get('event') ?? '';

  readonly events = signal<EventPlan[]>([]);
  readonly isLoadingEvents = signal(true);
  readonly eventsError = signal('');

  private readonly photos = signal<File[]>([]);
  readonly hasTriedWithoutPhotos = signal(false);
  readonly result = signal<ScanResult | null>(null);
  readonly isScanning = signal(false);
  readonly aiError = signal('');

  readonly pendingAction = signal<PendingAction>(null);
  readonly requirementEventId = signal('');
  readonly isWorking = signal(false);
  readonly actionError = signal('');
  readonly doneMessage = signal('');

  readonly confirmTitle = computed(() => (this.pendingAction() === 'cart' ? 'Add the items to your cart?' : 'Add to the event requirements?'));
  readonly confirmMessage = computed(() => {
    const items = this.result()?.items ?? [];
    if (this.pendingAction() === 'cart') return `${items.filter(isBuyable).length} item(s) will be added to your cart. You pay in the normal checkout.`;
    const eventName = this.events().find((event) => event.id === this.requirementEventId())?.name;
    return eventName ? `${foundItems(items).length} line(s) will be added to the checklist of "${eventName}".` : 'Choose an event first.';
  });

  constructor() {
    void this.loadEvents();
  }

  async loadEvents(): Promise<void> {
    this.isLoadingEvents.set(true);
    this.eventsError.set('');
    try {
      const userId = this.auth.profile()?.id;
      this.events.set(userId ? await this.scanner.loadEvents(userId) : []);
      if (this.events().some((event) => event.id === this.linkedEventId)) this.requirementEventId.set(this.linkedEventId);
    } catch {
      this.eventsError.set(EVENTS_ERROR);
    } finally {
      this.isLoadingEvents.set(false);
    }
  }

  onPhotosChosen(files: File[]): void {
    this.photos.set(files);
    if (files.length > 0) this.hasTriedWithoutPhotos.set(false);
  }

  /** This form has no [formGroup], so Angular's ngSubmit does not exist here: stop the browser's own submit, which would reload the page. */
  onFormSubmit(submitEvent: Event): void {
    submitEvent.preventDefault();
    void this.scan();
  }

  async scan(): Promise<void> {
    if (this.isScanning()) return;
    if (this.photos().length === 0) {
      this.hasTriedWithoutPhotos.set(true);
      return;
    }

    this.isScanning.set(true);
    this.aiError.set('');
    this.actionError.set('');
    this.doneMessage.set('');
    try {
      const photos = await this.readPhotos(this.photos());
      if (photos === null) {
        this.aiError.set(PHOTO_ERROR);
        return;
      }
      const answer = await this.gateway.runJson(roomScannerPrompt, { photoCount: photos.length }, photos);
      const items = await this.scanner.matchProducts(answer.data.products);
      this.result.set({ photos, roomType: answer.data.roomType, estimatedAreaM2: answer.data.estimatedAreaM2, placements: answer.data.placements, items });
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isScanning.set(false);
    }
  }

  /** The pictures as small data URLs (resized before they are sent), or null when the browser cannot read one of them. */
  private async readPhotos(files: File[]): Promise<string[] | null> {
    try {
      return await Promise.all(files.map((file) => prepareImage(file)));
    } catch {
      return null;
    }
  }

  retake(): void {
    this.result.set(null);
    this.photos.set([]);
    this.aiError.set('');
    this.actionError.set('');
    this.doneMessage.set('');
  }

  onRequirementEventChange(changeEvent: Event): void {
    this.requirementEventId.set((changeEvent.target as HTMLSelectElement).value);
  }

  async onConfirm(): Promise<void> {
    const action = this.pendingAction();
    this.pendingAction.set(null);
    const scanned = this.result();
    if (!action || !scanned || this.isWorking()) return;
    if (action === 'requirements' && !this.requirementEventId()) {
      this.actionError.set('Choose an event first.');
      return;
    }

    this.isWorking.set(true);
    this.actionError.set('');
    this.doneMessage.set('');
    try {
      if (action === 'cart') await this.addToCart(scanned);
      else await this.addToRequirements(scanned);
    } catch {
      this.actionError.set(ACTION_ERROR);
    } finally {
      this.isWorking.set(false);
    }
  }

  private async addToCart(scanned: ScanResult): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId) throw new Error('not logged in');
    const count = await this.scanner.addToCart(userId, scanned.items);
    this.doneMessage.set(`${count} item(s) added to your cart.`);
  }

  private async addToRequirements(scanned: ScanResult): Promise<void> {
    const count = await this.scanner.addToRequirements(this.requirementEventId(), scanned.items);
    this.doneMessage.set(`${count} line(s) added to the event requirements.`);
  }
}
