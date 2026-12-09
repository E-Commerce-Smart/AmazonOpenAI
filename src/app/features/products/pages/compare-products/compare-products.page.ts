import type { Product } from '@data/models/product.model';
import { ProductCartService } from '../../services/product-cart.service';
import { Router } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { I18nService } from '@core/i18n/i18n.service';
import { ComparisonService } from '../../services/comparison.service';
import { ProductsRepository } from '@data/repositories/products.repository';

@Component({
  selector: 'app-compare-products',
  imports: [RouterLink, DataStateComponent],
  templateUrl: './compare-products.page.html',
  styleUrl: './compare-products.page.scss',
})
export class CompareProductsPage {
  private readonly cart = inject(ProductCartService);
  private readonly cartRouter = inject(Router);
  private readonly auth = inject(AuthService);
  readonly feedback = signal('');
  readonly adding = signal(false);
  async add(item: Product) {
    if (this.adding()) return;
    const user = this.auth.profile();
    if (!user) {
      await this.cartRouter.navigate(['/auth/login']);
      return;
    }
    this.adding.set(true);
    try {
      await this.cart.add(user.id, item, 1);
      this.feedback.set('Added to your cart.');
    } catch {
      this.feedback.set('Could not add the item to your cart. Check availability and try again.');
    } finally {
      this.adding.set(false);
    }
  }
  readonly i18n = inject(I18nService);
  readonly comparison = inject(ComparisonService);
  private readonly productsRepository = inject(ProductsRepository);
  readonly products = signal<Awaited<ReturnType<typeof this.loadproducts>>>([]);
  readonly productsState = signal({ loading: true, error: '' });
  private async loadproducts() {
    const rows = await firstValueFrom(this.productsRepository.list());
    return rows.filter((row) => row.status === 'published');
  }
  async refreshproducts() {
    this.productsState.set({ loading: true, error: '' });
    try {
      this.products.set(await this.loadproducts());
      this.productsState.set({ loading: false, error: '' });
    } catch {
      this.productsState.set({
        loading: false,
        error: 'Unable to load products. Please try again.',
      });
    }
  }
  readonly selected = computed(() =>
    this.comparison.ids().flatMap((id) => this.products().filter((product) => product.id === id)),
  );
  readonly specs = computed(() => [
    ...new Set(
      this.selected().flatMap((product) => product.specifications.map((spec) => spec.label)),
    ),
  ]);
  readonly bestPrice = computed(() =>
    Math.min(
      ...this.selected().map((item) =>
        item.salePrice == null ? Infinity : this.i18n.convert(item.salePrice, item.currency),
      ),
    ),
  );
  readonly bestRating = computed(() =>
    Math.max(...this.selected().map((item) => item.rating.average)),
  );
  constructor() {
    void this.refreshproducts();
  }
}
