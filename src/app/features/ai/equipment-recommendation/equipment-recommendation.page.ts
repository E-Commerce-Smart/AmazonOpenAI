import { AuthService } from '@core/auth/auth.service';
import { EventsRepository } from '@data/repositories/events.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { ConfirmDialogComponent } from '@shared/ui';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { I18nService } from '@core/i18n/i18n.service';
import { AiGateway } from '@core/ai/ai-gateway.service';
import { ActivatedRoute } from '@angular/router';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';

@Component({
  selector: 'app-equipment-recommendation',
  imports: [RouterLink, ReactiveFormsModule, DataStateComponent, ConfirmDialogComponent],
  templateUrl: './equipment-recommendation.page.html',
  styleUrl: './equipment-recommendation.page.scss',
})
export class EquipmentRecommendationPage {
  private readonly gateway = inject(AiGateway);
  private readonly products = inject(ProductsRepository);
  readonly i18n = inject(I18nService);
  readonly eventId = inject(ActivatedRoute).snapshot.queryParamMap.get('event');
  readonly prompt = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(10), Validators.maxLength(1000)],
  });
  readonly examples = [
    'Outdoor wedding for 80 guests',
    'Projector and sound for a conference',
    'Tables and lighting for a dinner',
  ];
  readonly loading = signal(false);
  readonly attempted = signal(false);
  readonly error = signal('');
  readonly mock = signal(false);
  readonly results = signal<{ product: Product; quantity: number; reason: string }[]>([]);
  private readonly auth = inject(AuthService);
  private readonly events = inject(EventsRepository);
  private readonly requirements = inject(EventRequirementsRepository);
  readonly pendingItem = signal<{ product: Product; quantity: number } | null>(null);
  readonly saving = signal(false);
  readonly feedback = signal('');
  readonly start = signal('');
  readonly end = signal('');

  async saveRequirement() {
    const chosen = this.pendingItem();
    const user = this.auth.profile();
    if (!chosen || !user || !this.eventId || this.saving()) return;
    this.saving.set(true);
    this.pendingItem.set(null);
    try {
      const event = await firstValueFrom(this.events.get(this.eventId));
      if (
        event.userId !== user.id ||
        event.status === 'cancelled' ||
        event.status === 'completed'
      ) {
        this.feedback.set('You can only add equipment to an active event you own.');
        return;
      }
      const mode = chosen.product.offerType === 'rent' ? 'rent' : 'buy';
      const quantity = Math.max(1, Math.round(chosen.quantity));
      const existing = await firstValueFrom(this.requirements.list({ eventId: event.id }));
      if (
        !existing.some(
          (row) =>
            row.eventId === event.id &&
            row.linkedItem?.type === 'product' &&
            row.linkedItem.id === chosen.product.id,
        )
      ) {
        await firstValueFrom(
          this.requirements.create({
            eventId: event.id,
            label: chosen.product.name,
            category: 'other',
            quantity,
            priority: 'medium',
            status: 'linked',
            linkedItem: { type: 'product', id: chosen.product.id, mode },
          }),
        );
      }
      this.feedback.set('Equipment linked to your event requirements.');
    } catch {
      this.feedback.set('Could not save this event requirement. Try again.');
    } finally {
      this.saving.set(false);
    }
  }

  checkDates(product: Product): boolean {
    const start = this.start(),
      end = this.end();
    return (
      start < end &&
      start >= product.availability.from.slice(0, 10) &&
      end <= product.availability.to.slice(0, 10) &&
      !product.availability.blockedDates?.some(
        (date) => date.slice(0, 10) >= start && date.slice(0, 10) < end,
      )
    );
  }

  async run() {
    if (this.loading() || this.prompt.invalid || this.prompt.value.trim().length < 10) return;
    this.loading.set(true);
    this.error.set('');
    this.attempted.set(true);
    this.results.set([]);
    try {
      const [response, catalog] = await Promise.all([
        this.gateway.run<{ items?: { query: string; quantity: number; why: string }[] }>({
          feature: 'equipment-recommendation',
          prompt: this.prompt.value.trim(),
          params: { eventId: this.eventId },
        }),
        firstValueFrom(this.products.list()),
      ]);
      this.mock.set(response.model === 'mock');
      const published = catalog.filter((item) => item.status === 'published');
      const items = new Map<string, { product: Product; quantity: number; reason: string }>();
      for (const suggestion of response.suggestedItems.filter((item) => item.type === 'product')) {
        const product = published.find((item) => item.id === suggestion.id);
        if (product)
          items.set(product.id, {
            product,
            quantity: Math.max(1, suggestion.quantity ?? 1),
            reason: suggestion.reason,
          });
      }
      for (const suggestion of response.data.items ?? []) {
        const query = suggestion.query.trim().toLowerCase();
        const product =
          query &&
          published.find((item) =>
            (item.name + ' ' + item.tags.join(' ')).toLowerCase().includes(query),
          );
        if (product && !items.has(product.id))
          items.set(product.id, {
            product,
            quantity: Math.max(1, suggestion.quantity),
            reason: suggestion.why,
          });
      }
      this.results.set([...items.values()]);
    } catch {
      this.error.set('Recommendations are unavailable. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }
}
