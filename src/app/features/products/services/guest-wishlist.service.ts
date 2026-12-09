import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class GuestWishlistService {
  private readonly document = inject(DOCUMENT);
  private readonly storageKey = 'marketplace-guest-wishlist';
  private readonly saved = signal<string[]>(this.read());
  readonly productIds = this.saved.asReadonly();

  save(productId: string): void {
    if (!productId || this.productIds().includes(productId)) return;
    this.update([...this.productIds(), productId]);
  }

  remove(productId: string): void {
    this.update(this.productIds().filter((id) => id !== productId));
  }

  private read(): string[] {
    try {
      const initial: unknown = JSON.parse(
        this.document.defaultView?.localStorage.getItem(this.storageKey) ?? '[]',
      );
      if (!Array.isArray(initial)) return [];
      return [...new Set(initial.filter((id): id is string => typeof id === 'string' && !!id))];
    } catch {
      return [];
    }
  }

  private update(ids: string[]): void {
    this.saved.set(ids);
    try {
      this.document.defaultView?.localStorage.setItem(this.storageKey, JSON.stringify(ids));
    } catch {
      // Browser storage may be unavailable. Keep the wishlist for this session.
    }
  }
}
