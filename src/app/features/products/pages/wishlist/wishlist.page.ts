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
import { ProductCardComponent } from '../../components/product-card.component';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { FavoritesRepository } from '@data/repositories/favorites.repository';

type WishlistEntry = Pick<Favorite, 'id' | 'itemType' | 'itemId'> & { userId?: string };

@Component({
  selector: 'app-wishlist',
  imports: [RouterLink, DataStateComponent, ProductCardComponent],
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
  readonly tab = signal<'product' | 'service'>('product');
  readonly loading = signal(true);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly removing = signal(false);
  readonly confirm = signal<WishlistEntry | null>(null);
  private readonly accountRows = signal<Favorite[]>([]);
  readonly rows = computed<WishlistEntry[]>(() => {
    const profile = this.auth.profile();
    if (profile) return this.accountRows().filter((row) => row.userId === profile.id);
    return this.guestWishlist.productIds().map((id) => ({ id, itemType: 'product', itemId: id }));
  });
  readonly catalog = signal<Awaited<ReturnType<typeof this.fetchCatalog>> | null>(null);
  readonly items = computed(() => {
    const tab = this.guestMode() ? 'product' : this.tab();
    return this.rows().filter((row) => row.itemType === tab);
  });
  constructor() {
    void this.load();
  }
  private fetchCatalog(includeServices: boolean) {
    return firstValueFrom(
      forkJoin({
        products: this.products.list(),
        services: includeServices ? this.services.list() : of([]),
      }),
    );
  }
  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.whenReady();
      const user = this.auth.profile();
      if (!user) {
        if (this.rows().length) this.catalog.set(await this.fetchCatalog(false));
        return;
      }
      const [rows, catalog] = await Promise.all([
        firstValueFrom(this.favorites.list({ userId: user.id })),
        this.fetchCatalog(true),
      ]);
      this.accountRows.set(rows.filter((row) => row.userId === user.id));
      this.catalog.set(catalog);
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
