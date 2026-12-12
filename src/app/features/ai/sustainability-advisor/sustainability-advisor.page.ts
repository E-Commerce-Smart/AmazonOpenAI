// Module #21   |   Owner: Alaa   |   URL: /ai/sustainability-advisor
// Suggests greener real catalog alternatives for an event and replaces them in requirements.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import type { EventRequirement } from '@data/models/event-requirement.model';
import type { Product } from '@data/models/product.model';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import {
  filterCatalogAlternatives,
  sustainabilityAdvisorPrompt,
  type SustainabilityAlternative,
  type SustainabilityOutput,
} from './sustainability-advisor.prompt';

const LOAD_ERROR = 'We could not load events or catalog items. Please try again.';
const REPLACE_ERROR = 'Could not update the requirement.';

@Component({
  selector: 'app-sustainability-advisor-page',
  imports: [
    ReactiveFormsModule,
    ConfirmDialogComponent,
    DataStateComponent,
    FormFieldComponent,
    PageHeaderComponent,
  ],
  template: `
    <section class="page">
      <app-page-header
        title="AI sustainability advisor"
        subtitle="Discover reusable, energy-efficient catalog alternatives for your event requirements."
      />

      @if (actionMessage()) {
        <p class="success" role="status">{{ actionMessage() }}</p>
      }
      @if (actionError()) {
        <p class="error" role="alert">{{ actionError() }}</p>
      }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="events().length === 0"
        emptyTitle="No events found"
        emptyMessage="Create an event first to get sustainability recommendations."
        (retry)="load()"
      >
        <form class="panel" [formGroup]="form" (ngSubmit)="analyze()" novalidate>
          <app-form-field label="Select event" [control]="form.controls.eventId" [required]="true">
            <select [formControl]="form.controls.eventId" (change)="onEventChanged()">
              <option value="">Choose an event…</option>
              @for (ev of events(); track ev.id) {
                <option [value]="ev.id">{{ ev.name }}</option>
              }
            </select>
          </app-form-field>

          <button type="submit" class="primary" [disabled]="isAnalyzing()">
            {{ isAnalyzing() ? 'Finding greener options…' : 'Get greener alternatives' }}
          </button>
        </form>

        @if (aiError()) {
          <p class="error" role="alert">{{ aiError() }}</p>
        }

        @if (result(); as advice) {
          <section class="panel">
            <h2>Recommended swaps</h2>
            <p class="muted">AI suggestion — check before you rely on it. All suggested replacements exist in the catalog.</p>

            @for (alt of advice.alternatives; track alt.currentId + alt.betterId) {
              <article class="swap-card">
                <div>
                  <p><strong>Current:</strong> {{ productName(alt.currentId) }} → <strong>Greener:</strong> {{ productName(alt.betterId) }}</p>
                  <p class="muted">{{ alt.reason }}</p>
                </div>
                <button type="button" class="primary" (click)="pendingSwap.set(alt)">
                  Replace in requirements
                </button>
              </article>
            } @empty {
              <p class="muted">No catalog swaps suggested for the current requirements.</p>
            }

            @if (advice.tips.length > 0) {
              <h3>Waste-reduction tips</h3>
              <ul>
                @for (tip of advice.tips; track $index) {
                  <li>{{ tip }}</li>
                }
              </ul>
            }
          </section>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="pendingSwap() !== null"
        title="Replace item in requirements?"
        [message]="'Switch to ' + productName(pendingSwap()?.betterId ?? '') + ' in your event requirements?'"
        confirmLabel="Replace"
        (confirmed)="confirmReplace()"
        (cancelled)="pendingSwap.set(null)"
      />
    </section>
  `,
  styles: `
    .page {
      max-width: 60rem;
      margin: var(--space-4) auto;
      padding-inline: var(--space-3);
    }
    .panel {
      border: 1px solid var(--c-border);
      border-radius: var(--radius-lg);
      background: var(--c-surface);
      box-shadow: var(--shadow);
      padding: var(--space-4);
      margin-block-end: var(--space-4);
    }
    button {
      border-radius: var(--radius-pill);
      font-weight: 600;
      padding: 0.45rem 1.1rem;
    }
    .swap-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--c-border);
      border-radius: var(--radius);
      background: var(--c-bg);
      margin-block-end: var(--space-2);
    }
    .muted {
      color: var(--c-muted);
      font-size: var(--fs-md);
    }
    .error {
      color: var(--c-danger);
    }
    .success {
      color: var(--c-success);
    }
    .primary {
      background: var(--c-accent);
      color: var(--c-on-accent);
      border-color: transparent;
    }
  `,
})
export class SustainabilityAdvisorPage {
  private readonly route = inject(ActivatedRoute);
  private readonly ai = inject(AiGateway);
  private readonly auth = inject(AuthService);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly requirementsRepository = inject(EventRequirementsRepository);
  private readonly productsRepository = inject(ProductsRepository);

  readonly events = signal<EventPlan[]>([]);
  readonly requirements = signal<EventRequirement[]>([]);
  readonly products = signal<Product[]>([]);

  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isAnalyzing = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly result = signal<SustainabilityOutput | null>(null);
  readonly pendingSwap = signal<SustainabilityAlternative | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly form = new FormGroup({
    eventId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  readonly selectedEvent = computed(() =>
    this.events().find((ev) => ev.id === this.form.controls.eventId.value) ?? null,
  );

  constructor() {
    const queryEventId = this.route.snapshot.queryParamMap.get('event');
    if (queryEventId) {
      this.form.controls.eventId.setValue(queryEventId);
    }
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id ?? '';
      const [events, products] = await Promise.all([
        userId ? firstValueFrom(this.eventsRepository.list({ userId })) : Promise.resolve([]),
        firstValueFrom(this.productsRepository.list({ status: 'published' })),
      ]);
      this.events.set(events ?? []);
      this.products.set(products ?? []);

      if (!this.form.controls.eventId.value && (events ?? []).length > 0) {
        this.form.controls.eventId.setValue(events![0].id);
      }
      await this.loadRequirements();
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async onEventChanged(): Promise<void> {
    this.result.set(null);
    await this.loadRequirements();
  }

  productName(id: string): string {
    return this.products().find((p) => p.id === id)?.name ?? `#${id}`;
  }

  async analyze(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const event = this.selectedEvent();
    if (!event) return;

    this.isAnalyzing.set(true);
    this.aiError.set(null);
    this.actionMessage.set(null);
    try {
      await this.loadRequirements();
      const linkedReqs = this.requirements().filter((r) => r.linkedItem?.id);
      const currentItems = linkedReqs.map((r) => ({
        id: r.linkedItem!.id,
        name: this.productName(r.linkedItem!.id),
      }));
      const catalogOptions = this.products().map((p) => ({
        id: p.id,
        name: p.name,
        tags: p.tags ?? [],
      }));

      const answer = await this.ai.runJson(sustainabilityAdvisorPrompt, {
        eventName: event.name,
        currentItems,
        catalogOptions,
      });

      const catalogIds = new Set(this.products().map((p) => p.id));
      this.result.set({
        alternatives: filterCatalogAlternatives(answer.data.alternatives, catalogIds),
        tips: answer.data.tips,
      });
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Could not load sustainability advice.');
    } finally {
      this.isAnalyzing.set(false);
    }
  }

  async confirmReplace(): Promise<void> {
    const swap = this.pendingSwap();
    this.pendingSwap.set(null);
    if (!swap) return;

    const req = this.requirements().find((r) => r.linkedItem?.id === swap.currentId);
    if (!req) {
      this.actionError.set('Matching requirement was not found.');
      return;
    }

    this.actionError.set(null);
    try {
      const updated = await firstValueFrom(
        this.requirementsRepository.update(req.id, {
          linkedItem: { type: 'product', id: swap.betterId, mode: req.linkedItem?.mode },
          status: 'linked',
        }),
      );
      this.requirements.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
      this.actionMessage.set(`Updated "${req.label}" to ${this.productName(swap.betterId)}.`);
    } catch {
      this.actionError.set(REPLACE_ERROR);
    }
  }

  private async loadRequirements(): Promise<void> {
    const eventId = this.form.controls.eventId.value;
    if (!eventId) {
      this.requirements.set([]);
      return;
    }
    const reqs = (await firstValueFrom(this.requirementsRepository.list({ eventId }))) ?? [];
    this.requirements.set(reqs);
  }
}
