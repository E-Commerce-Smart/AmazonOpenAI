import { Component, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { I18nService } from '@core/i18n/i18n.service';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
import { ProductCardComponent } from '../../components/product-card.component';
import { ComparisonService } from '../../services/comparison.service';
import { ProductsRepository } from '@data/repositories/products.repository';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { GuestWishlistService } from '../../services/guest-wishlist.service';
import { PRODUCT_CATEGORY_OPTIONS, productMatchesCategory } from './product-categories.logic';

@Component({
  selector: 'app-products-listing',
  imports: [RouterLink, DataStateComponent, ProductCardComponent, AiSlot],
  templateUrl: './products-listing.page.html',
  styleUrls: ['./products-listing.page.scss', './products-filters.scss', './products-pagination.scss'],
})
export class ProductsListingPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesRepository);
  readonly guestWishlist = inject(GuestWishlistService);
  readonly usingGuestWishlist = computed(() => !this.auth.profile());
  readonly i18n = inject(I18nService);
  readonly comparison = inject(ComparisonService);
  readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly message = signal('');
  readonly saving = signal(false);
  readonly savedProducts = signal<Set<string>>(new Set());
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
  private readonly categoriesRepository = inject(CategoriesRepository);
  readonly categories = signal<Awaited<ReturnType<typeof this.loadcategories>>>([]);
  readonly categoriesState = signal({ loading: true, error: '' });
  private async loadcategories() {
    const rows = await firstValueFrom(this.categoriesRepository.list());
    return rows;
  }
  async refreshcategories() {
    this.categoriesState.set({ loading: true, error: '' });
    try {
      this.categories.set(await this.loadcategories());
      this.categoriesState.set({ loading: false, error: '' });
    } catch {
      this.categoriesState.set({
        loading: false,
        error: 'Unable to load categories. Please try again.',
      });
    }
  }
  readonly cities = computed(() =>
    [...new Set(this.products().map((product) => product.location.city))].sort(),
  );
  readonly companies = computed(() => [
    ...new Map(this.products().map((product) => [product.companyId, product.company.name])),
  ]);
  readonly categoryOptions = PRODUCT_CATEGORY_OPTIONS;
  readonly page = computed(() =>
    Math.min(
      Math.max(1, Math.ceil(this.filtered().length / 12)),
      Math.max(1, Math.trunc(Number(this.params().get('page')) || 1)),
    ),
  );
  private price(product: Product) {
    const amount =
      this.params().get('offer') === 'rent'
        ? product.rentPriceDaily
        : (product.salePrice ?? product.rentPriceDaily);
    return amount == null ? Infinity : this.i18n.convert(amount, product.currency);
  }
  readonly filtered = computed(() => {
    const p = this.params();
    const selectedCategory = p.get('category') ?? '';
    const filtered = this.products().filter((item) => {
      const date = p.get('date');
      const offer = p.get('offer');
      return (
        productMatchesCategory(item, this.categories(), selectedCategory) &&
        (!p.get('city') || item.location.city === p.get('city')) &&
        (!p.get('company') || item.companyId === p.get('company')) &&
        (!offer ||
          item.offerType === offer ||
          (item.offerType === 'both' && (offer === 'sale' || offer === 'rent'))) &&
        (!p.get('min') || this.price(item) >= Number(p.get('min'))) &&
        (!p.get('max') || this.price(item) <= Number(p.get('max'))) &&
        item.rating.average >= Number(p.get('rating') ?? 0) &&
        (!date ||
          (item.quantity.total > item.quantity.sold &&
            date >= item.availability.from.slice(0, 10) &&
            date <= item.availability.to.slice(0, 10) &&
            !item.availability.blockedDates?.some((blocked) => blocked.slice(0, 10) === date)))
      );
    });
    switch (p.get('sort')) {
      case 'price-asc':
        return filtered.sort((a, b) => this.price(a) - this.price(b));
      case 'price-desc':
        return filtered.sort((a, b) => this.price(b) - this.price(a));
      case 'rating':
        return filtered.sort((a, b) => b.rating.average - a.rating.average);
      default:
        return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
  });
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / 12)));
  /** The page buttons: all of them when there are few, otherwise the first, the neighbours of the current page and the last. */
  readonly pageNumbers = computed<(number | '…')[]>(() => {
    const count = this.pageCount();
    const current = this.page();
    if (count <= 6) return Array.from({ length: count }, (_, index) => index + 1);
    const wanted = new Set([1, count, current - 1, current, current + 1].filter((n) => n >= 1 && n <= count));
    const numbers = [...wanted].sort((a, b) => a - b);
    const result: (number | '…')[] = [];
    numbers.forEach((number, index) => {
      if (index > 0 && number - numbers[index - 1] > 1) result.push('…');
      result.push(number);
    });
    return result;
  });
  readonly visible = computed(() =>
    this.filtered().slice((this.page() - 1) * 12, this.page() * 12),
  );
  constructor() {
    void this.refreshproducts();
    void this.refreshcategories();
  }
  setFilter(key: string, value: string) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: key === 'page' ? { page: value } : { [key]: value || null, page: null },
      queryParamsHandling: 'merge',
    });
  }
  compare(id: string) {
    this.message.set(this.comparison.toggle(id) ? '' : 'You can compare up to four products.');
  }
  async save(product: Product) {
    if (this.saving()) return;
    await this.auth.whenReady();
    const user = this.auth.profile();
    if (!user) {
      this.guestWishlist.save(product.id);
      this.message.set('Saved to the wishlist on this browser.');
      return;
    }
    this.saving.set(true);
    try {
      const rows = await firstValueFrom(
        this.favorites.list({ userId: user.id, itemId: product.id, itemType: 'product' }),
      );
      if (
        !rows.some(
          (row) =>
            row.userId === user.id && row.itemType === 'product' && row.itemId === product.id,
        )
      ) {
        await firstValueFrom(
          this.favorites.create({ userId: user.id, itemType: 'product', itemId: product.id }),
        );
      }
      this.savedProducts.update((productIds) => new Set(productIds).add(product.id));
      this.message.set('Saved to your wishlist.');
    } catch {
      this.message.set('Unable to save this product. Try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
