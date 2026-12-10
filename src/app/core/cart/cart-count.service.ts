// OWNER: Wadea (wadea) — how many things are in the logged-in person's cart, for the badge in the header.
// It reloads when someone logs in or out, and whenever any code changes a cart (see data-changes.ts).
import { effect, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { dataChanges } from '@core/data-access/data-changes';
import type { Cart } from '@data/models/cart.model';
import { CartsRepository } from '@data/repositories/carts.repository';

/** Pieces in the cart, not lines: 3 chairs in one line count as 3. */
export function countCartItems(cart: Pick<Cart, 'items'> | null | undefined): number {
  // The database drops empty lists, so an empty cart has no `items` at all.
  return (cart?.items ?? []).reduce((total, item) => total + item.quantity, 0);
}

@Injectable({ providedIn: 'root' })
export class CartCountService {
  private readonly auth = inject(AuthService);
  private readonly cartsRepository = inject(CartsRepository);
  private latestRequest = 0;

  readonly count = signal(0);

  constructor() {
    effect(() => {
      void this.refresh(this.auth.profile()?.id ?? null);
    });
    dataChanges
      .pipe(
        filter((collection) => collection === 'carts'),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.refresh(this.auth.profile()?.id ?? null));
  }

  private async refresh(userId: string | null): Promise<void> {
    const request = ++this.latestRequest;
    if (!userId) {
      this.count.set(0);
      return;
    }
    try {
      const carts = await firstValueFrom(this.cartsRepository.list({ userId }));
      // An older answer must not overwrite a newer one (every person has at most one cart, like ShopCartService.loadCart).
      if (request === this.latestRequest) this.count.set(countCartItems(carts[0]));
    } catch {
      // The badge is a nicety: if the cart cannot be read now, keep the old number.
    }
  }
}
