import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { I18nService } from '@core/i18n/i18n.service';
import { AiGateway } from '@core/ai/ai-gateway.service';
import { DestroyRef } from '@angular/core';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';

@Component({
  selector: 'app-visual-search',
  imports: [RouterLink, DataStateComponent],
  templateUrl: './visual-search.page.html',
  styleUrl: './visual-search.page.scss',
})
export class VisualSearchPage {
  private readonly gateway = inject(AiGateway);
  private readonly products = inject(ProductsRepository);
  readonly i18n = inject(I18nService);
  readonly preview = signal('');
  readonly loading = signal(false);
  readonly attempted = signal(false);
  readonly error = signal('');
  readonly uploadError = signal('');
  readonly title = signal('');
  readonly mock = signal(false);
  readonly attributes = signal<string[]>([]);
  readonly matches = signal<Product[]>([]);
  private file: File | null = null;
  constructor() {
    inject(DestroyRef).onDestroy(() => this.release());
  }
  private release() {
    if (this.preview()) URL.revokeObjectURL(this.preview());
  }
  paste(event: ClipboardEvent) {
    const file = event.clipboardData?.files[0];
    if (file) {
      event.preventDefault();
      this.choose(file);
    }
  }
  choose(file?: File) {
    if (!file || this.loading()) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      this.uploadError.set('Choose a JPEG, PNG or WebP image under 10 MB.');
      return;
    }
    this.release();
    this.file = file;
    this.preview.set(URL.createObjectURL(file));
    this.attempted.set(false);
    this.uploadError.set('');
  }
  async run() {
    if (!this.file || this.loading()) return;
    this.loading.set(true);
    this.attempted.set(true);
    this.matches.set([]);
    this.error.set('');
    this.title.set('');
    this.attributes.set([]);
    try {
      const answer = await this.gateway.run<{
        label?: string;
        attributes?: string[];
        queries?: string[];
      }>({ feature: 'visual-search', images: [this.file] });
      this.mock.set(answer.model === 'mock');
      this.title.set(answer.data.label ?? '');
      this.attributes.set(answer.data.attributes ?? []);
      const products = await firstValueFrom(this.products.list());
      const suggested = new Set(
        answer.suggestedItems.filter((item) => item.type === 'product').map((item) => item.id),
      );
      const tokens = [
        ...new Set(
          (answer.data.queries ?? [])
            .flatMap((query) => query.toLowerCase().split(/\W+/))
            .filter((word) => word.length > 2),
        ),
      ];
      this.matches.set(
        products
          .filter((item) => item.status === 'published')
          .map((item) => {
            const text = (
              item.name +
              ' ' +
              item.tags.join(' ') +
              ' ' +
              item.description
            ).toLowerCase();
            return {
              item,
              score:
                (suggested.has(item.id) ? 10 : 0) +
                tokens.filter((token) => text.includes(token)).length,
            };
          })
          .filter((match) => match.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 12)
          .map((match) => match.item),
      );
    } catch {
      this.error.set('Visual search could not finish. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }
}
