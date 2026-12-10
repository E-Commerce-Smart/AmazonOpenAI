import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { Product } from '@data/models/product.model';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { equipmentRecommendationPrompt, type RecommendationOutput } from './equipment-recommendation.prompt';
import { matchEquipment, type EquipmentRecommendation } from './equipment-recommendation.logic';

const MIN_DESCRIPTION_LENGTH = 10;
const MAX_DESCRIPTION_LENGTH = 1000;

@Component({
  selector: 'app-equipment-recommendation',
  imports: [RouterLink, ReactiveFormsModule, DataStateComponent, ConfirmDialogComponent, FormFieldComponent, PageHeaderComponent],
  templateUrl: './equipment-recommendation.page.html',
  styleUrl: './equipment-recommendation.page.scss',
})
export class EquipmentRecommendationPage {
  private readonly gateway = inject(AiGateway);
  private readonly products = inject(ProductsRepository);
  private readonly auth = inject(AuthService);
  private readonly events = inject(EventsRepository);
  private readonly requirements = inject(EventRequirementsRepository);
  private readonly route = inject(ActivatedRoute);

  readonly i18n = inject(I18nService);
  readonly eventId = this.route.snapshot.queryParamMap.get('event');
  readonly description = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(MIN_DESCRIPTION_LENGTH), Validators.maxLength(MAX_DESCRIPTION_LENGTH)],
  });
  readonly guests = new FormControl(80, {
    nonNullable: true,
    validators: [Validators.required, Validators.min(1), Validators.max(1000), Validators.pattern(/^[1-9]\d{0,3}$/)],
  });
  readonly examples = [
    'Outdoor wedding with dinner for 80 guests',
    'Conference presentation for 150 guests',
    'Garden birthday party for 40 guests',
  ];
  readonly loading = signal(false);
  readonly attempted = signal(false);
  readonly error = signal('');
  readonly mock = signal(false);
  readonly results = signal<EquipmentRecommendation[]>([]);
  readonly pendingItem = signal<EquipmentRecommendation | null>(null);
  readonly saving = signal(false);
  readonly feedback = signal('');
  readonly start = signal('');
  readonly end = signal('');
  readonly signedIn = computed(() => !!this.auth.profile());
  readonly purchaseEstimates = computed(() => this.totalsByCurrency('salePrice'));
  readonly rentalEstimates = computed(() => this.totalsByCurrency('rentPriceDaily'));

  useExample(example: string): void {
    this.description.setValue(example);
    this.description.markAsTouched();
  }

  async run(): Promise<void> {
    this.description.markAsTouched();
    this.guests.markAsTouched();
    if (this.loading() || this.description.invalid || this.guests.invalid) return;

    this.loading.set(true);
    this.error.set('');
    this.feedback.set('');
    this.attempted.set(true);
    this.results.set([]);
    try {
      const input = {
        description: this.description.value.trim(),
        guests: this.guests.value,
        eventId: this.eventId,
      };
      const [answer, catalog] = await Promise.all([
        this.gateway.runJson(equipmentRecommendationPrompt, input),
        firstValueFrom(this.products.list()),
      ]);
      this.mock.set(answer.text?.includes('Demo answer') ?? false);
      this.results.set(matchEquipment(answer.data.items, catalog, answer.suggestedItems, input.guests));
    } catch (error) {
      this.error.set(error instanceof AiError ? error.message : 'Could not load recommendations. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  datesFit(product: Product): boolean {
    const startDate = this.start();
    const endDate = this.end();
    if (!startDate || !endDate || startDate >= endDate) return false;
    return startDate >= product.availability.from.slice(0, 10) &&
      endDate <= product.availability.to.slice(0, 10) &&
      !product.availability.blockedDates?.some((date) => date.slice(0, 10) >= startDate && date.slice(0, 10) < endDate);
  }

  private totalsByCurrency(priceType: 'salePrice' | 'rentPriceDaily'): Array<{ currency: Product['currency']; total: number }> {
    const totals = new Map<Product['currency'], number>();
    for (const row of this.results()) {
      const price = row.product[priceType];
      if (price == null) continue;
      const currentTotal = totals.get(row.product.currency) ?? 0;
      totals.set(row.product.currency, currentTotal + price * row.quantity);
    }
    return [...totals.entries()].map(([currency, total]) => ({ currency, total }));
  }

  async saveRequirement(): Promise<void> {
    const chosen = this.pendingItem();
    const user = this.auth.profile();
    if (!chosen || !user || !this.eventId || this.saving()) return;
    this.saving.set(true);
    this.pendingItem.set(null);
    this.feedback.set('');
    try {
      const event = await firstValueFrom(this.events.get(this.eventId));
      if (event.userId !== user.id || event.status === 'cancelled' || event.status === 'completed') {
        this.feedback.set('You can only add equipment to an active event you own.');
        return;
      }
      const mode = chosen.product.offerType === 'sale' ? 'buy' : 'rent';
      const existing = await firstValueFrom(this.requirements.list({ eventId: event.id }));
      const alreadyAdded = existing.some((row) => row.linkedItem?.type === 'product' && row.linkedItem.id === chosen.product.id);
      if (!alreadyAdded) {
        await firstValueFrom(this.requirements.create({
          eventId: event.id,
          label: chosen.product.name,
          category: 'other',
          quantity: chosen.quantity,
          priority: 'medium',
          status: 'linked',
          linkedItem: { type: 'product', id: chosen.product.id, mode },
        }));
      }
      this.feedback.set(alreadyAdded ? 'This product is already in your event requirements.' : 'Equipment added to your event requirements.');
    } catch {
      this.feedback.set('Could not save this event requirement. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
