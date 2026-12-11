import type { Product } from '@data/models/product.model';
import { ProductCartService } from '../../services/product-cart.service';
import { Router } from '@angular/router';
import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

import { firstValueFrom, forkJoin, of } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { GuestWishlistService } from '../../services/guest-wishlist.service';
import { AuthService } from '@core/auth/auth.service';
import type { Favorite } from '@data/models/favorite.model';
import { productPhotos } from '../../components/product-photo.logic';
import { I18nService } from '@core/i18n/i18n.service';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';

type WishlistEntry = Pick<Favorite, 'id' | 'itemType' | 'itemId'> & { userId?: string; createdAt?: string };
type ItemType = Favorite['itemType'];
type SortMode = 'recent' | 'oldest' | 'name';

const categories: { key: 'all' | ItemType; label: string; path: string; action: string }[] = [
  { key: 'all', label: 'All favorites', path: 'products', action: 'Browse equipment' },
  { key: 'product', label: 'Equipment', path: 'products', action: 'View product' },
  { key: 'venue', label: 'Venues', path: 'venues', action: 'View venue' },
  { key: 'service', label: 'Services', path: 'services', action: 'View service' },
  { key: 'catering', label: 'Catering', path: 'catering', action: 'View catering' },
  { key: 'company', label: 'Companies', path: 'companies', action: 'View company' },
];

@Component({
  selector: 'app-wishlist',
  imports: [RouterLink, DataStateComponent],
  templateUrl: './wishlist.page.html',
  styleUrl: './wishlist.page.scss',
})
export class WishlistPage {
  private readonly cart = inject(ProductCartService);
  private readonly cartRouter = inject(Router);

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
  private readonly auth = inject(AuthService);
  private readonly guestWishlist = inject(GuestWishlistService);
  readonly guestMode = computed(() => !this.auth.profile());
  private readonly favorites = inject(FavoritesRepository);
  private readonly products = inject(ProductsRepository);
  private readonly services = inject(ServicesRepository);
  private readonly venues = inject(VenuesRepository);
  private readonly catering = inject(CateringRepository);
  private readonly companies = inject(CompaniesRepository);
  private readonly i18n = inject(I18nService);
  readonly tab = signal<'all' | ItemType>('all');
  readonly sort = signal<SortMode>('recent');
  readonly loading = signal(true);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly removing = signal(false);
  readonly confirm = signal<WishlistEntry | null>(null);
  private readonly accountRows = signal<Favorite[]>([]);
  readonly rows = computed<WishlistEntry[]>(() => {
    const profile = this.auth.profile();
    if (profile) return this.accountRows().filter((row) => row.userId === profile.id);
    return [...this.guestWishlist.productIds()].reverse().map((id) => ({ id, itemType: 'product', itemId: id }));
  });
  readonly catalog = signal<Awaited<ReturnType<typeof this.fetchCatalog>> | null>(null);
  readonly tabs = computed(() => categories
    .map((category) => ({
      ...category,
      count: this.rows().filter((row) => category.key === 'all' || row.itemType === category.key).length,
    }))
    .filter((category) => category.key !== 'company' || category.count > 0 || this.tab() === 'company'));
  readonly items = computed(() => {
    const items = this.rows()
      .filter((row) => this.tab() === 'all' || row.itemType === this.tab())
      .map((row) => ({ row, details: this.details(row) }));
    const order = this.sort();
    if (order === 'name') return items.sort((a, b) => (a.details?.name ?? '').localeCompare(b.details?.name ?? ''));
    if (this.guestMode()) return order === 'oldest' ? items.reverse() : items;
    return items.sort((a, b) => {
      const dateOrder = (b.row.createdAt ?? '').localeCompare(a.row.createdAt ?? '');
      return order === 'recent' ? dateOrder : -dateOrder;
    });
  });
  constructor() {
    void this.load();
  }
  changeSort(value: string) {
    if (value === 'recent' || value === 'oldest' || value === 'name') this.sort.set(value);
  }
  private fetchCatalog(rows: WishlistEntry[]) {
    const types = new Set(rows.map((row) => row.itemType));
    return firstValueFrom(
      forkJoin({
        products: types.has('product') ? this.products.list() : of([]),
        services: types.has('service') ? this.services.list() : of([]),
        venues: types.has('venue') ? this.venues.list() : of([]),
        catering: types.has('catering') ? this.catering.list() : of([]),
        companies: types.has('company') ? this.companies.list() : of([]),
      }),
    );
  }
  private details(row: WishlistEntry) {
    const catalog = this.catalog();
    const category = categories.find((item) => item.key === row.itemType)!;
    const published = (item: { id: string; status: string }) => item.id === row.itemId && item.status === 'published';
    const product = row.itemType === 'product' ? catalog?.products.find(published) : undefined;
    const venue = row.itemType === 'venue' ? catalog?.venues.find(published) : undefined;
    const service = row.itemType === 'service' ? catalog?.services.find(published) : undefined;
    const catering = row.itemType === 'catering' ? catalog?.catering.find(published) : undefined;
    const company = row.itemType === 'company'
      ? catalog?.companies.find((item) => item.id === row.itemId && item.status === 'approved') : undefined;
    const item = product ?? venue ?? service ?? catering ?? company;
    if (!item) return null;

    const amount = product?.salePrice ?? product?.rentPriceDaily ?? venue?.pricing.price ??
      service?.pricing.basePrice ?? catering?.pricePerPerson;
    const currency = product?.currency ?? venue?.pricing.currency ?? service?.pricing.currency;
    const model = venue?.pricing.model ?? service?.pricing.model;
    const unit = catering ? 'person' : product && product.salePrice == null ? 'day' :
      model?.startsWith('per-') ? model.slice(4) : '';
    return {
      name: item.name,
      image: productPhotos('images' in item ? item.images : [item.coverUrl || item.logoUrl].filter(Boolean))[0],
      rating: item.rating,
      price: amount == null ? '' : this.i18n.formatMoney(amount, currency),
      unit,
      product,
      category,
    };
  }
  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.whenReady();
      const user = this.auth.profile();
      if (!user) {
        if (this.rows().length) this.catalog.set(await this.fetchCatalog(this.rows()));
        return;
      }
      const rows = await firstValueFrom(this.favorites.list({ userId: user.id }));
      this.accountRows.set(rows.filter((row) => row.userId === user.id));
      this.catalog.set(await this.fetchCatalog(this.rows()));
    } catch {
      this.error.set('Unable to load your wishlist.');
    } finally {
      this.loading.set(false);
    }
  }
  async remove() {
    const row = this.confirm();
    if (!row || this.removing() || row.userId !== this.auth.profile()?.id) return;
    this.removing.set(true);
    this.feedback.set('');
    try {
      if (row.userId) {
        await firstValueFrom(this.favorites.delete(row.id));
        this.accountRows.update((rows) => rows.filter((item) => item.id !== row.id));
      } else {
        this.guestWishlist.remove(row.itemId);
      }
      this.feedback.set('Removed from your wishlist.');
      this.confirm.set(null);
    } catch {
      this.feedback.set('Unable to remove the item. Try again.');
    } finally {
      this.removing.set(false);
    }
  }
}
