import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { I18nService } from '@core/i18n/i18n.service';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { DataStateComponent, PageHeaderComponent } from '@shared/ui';
import { matchVisualProducts, imageValidationMessage, type VisualProductMatch } from './visual-search.logic';
import { visualSearchPrompt } from './visual-search.prompt';

@Component({
  selector: 'app-visual-search',
  imports: [RouterLink, DataStateComponent, PageHeaderComponent],
  templateUrl: './visual-search.page.html',
  styleUrl: './visual-search.page.scss',
})
export class VisualSearchPage {
  private readonly gateway = inject(AiGateway);
  private readonly products = inject(ProductsRepository);
  private readonly route = inject(ActivatedRoute);

  readonly i18n = inject(I18nService);
  readonly productContext = this.route.snapshot.queryParamMap.get('product');
  readonly preview = signal('');
  readonly loading = signal(false);
  readonly attempted = signal(false);
  readonly error = signal('');
  readonly uploadError = signal('');
  readonly title = signal('');
  readonly mock = signal(false);
  readonly attributes = signal<string[]>([]);
  readonly matches = signal<VisualProductMatch[]>([]);
  private file: File | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.releasePreview());
  }

  paste(event: ClipboardEvent): void {
    const image = Array.from(event.clipboardData?.files ?? []).find((file) => file.type.startsWith('image/'));
    if (!image) return;
    event.preventDefault();
    this.choose(image);
  }

  choose(file?: File): void {
    if (!file || this.loading()) return;
    const validationMessage = imageValidationMessage(file);
    if (validationMessage) {
      this.clearSelection();
      this.uploadError.set(validationMessage);
      return;
    }
    this.clearSelection();
    this.file = file;
    this.preview.set(URL.createObjectURL(file));
    this.attempted.set(false);
    this.error.set('');
    this.uploadError.set('');
    this.title.set('');
    this.attributes.set([]);
    this.matches.set([]);
  }

  async run(): Promise<void> {
    if (!this.file || this.loading()) return;
    this.loading.set(true);
    this.attempted.set(true);
    this.matches.set([]);
    this.error.set('');
    this.title.set('');
    this.attributes.set([]);
    try {
      const answer = await this.gateway.runJson(
        visualSearchPrompt,
        { instruction: 'Identify the main event equipment item and provide concise terms for searching the product catalogue.' },
        [this.file],
      );
      this.mock.set(answer.text?.includes('Demo answer') ?? false);
      this.title.set(answer.data.label);
      this.attributes.set(answer.data.attributes);
      const catalog = await firstValueFrom(this.products.list());
      const verifiedIds = answer.suggestedItems
        .filter((item) => item.type === 'product')
        .map((item) => item.id);
      this.matches.set(matchVisualProducts(answer.data.queries, catalog, verifiedIds));
    } catch (error) {
      this.error.set(error instanceof AiError ? error.message : 'Visual search could not finish. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  private clearSelection(): void {
    this.releasePreview();
    this.file = null;
    this.preview.set('');
    this.attempted.set(false);
    this.matches.set([]);
    this.title.set('');
    this.attributes.set([]);
  }

  private releasePreview(): void {
    const preview = this.preview();
    if (preview.startsWith('blob:')) URL.revokeObjectURL(preview);
  }
}
