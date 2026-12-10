import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { dataChanges } from '@core/data-access/data-changes';
import { CartsRepository } from '@data/repositories/carts.repository';
import { CartCountService, countCartItems } from './cart-count.service';

const item = (quantity: number) => ({ quantity });

describe('countCartItems', () => {
  it('adds up the quantities of every line', () => {
    expect(countCartItems({ items: [item(2), item(3)] } as never)).toBe(5);
  });

  it('is 0 for no cart, or a cart without items (the database drops empty lists)', () => {
    expect(countCartItems(null)).toBe(0);
    expect(countCartItems({} as never)).toBe(0);
  });
});

describe('CartCountService', () => {
  function setup(carts: unknown[]) {
    const profile = signal<{ id: string } | null>({ id: 'user-1' });
    const list = vi.fn(() => of(carts));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { profile } },
        { provide: CartsRepository, useValue: { list } },
      ],
    });
    const service = TestBed.inject(CartCountService);
    return { service, profile, list };
  }

  async function settle(): Promise<void> {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it('counts the pieces in the cart of the logged-in person', async () => {
    const { service, list } = setup([{ items: [item(2), item(1)] }]);
    await settle();
    expect(list).toHaveBeenCalledWith({ userId: 'user-1' });
    expect(service.count()).toBe(3);
  });

  it('is 0 when nobody is logged in', async () => {
    const { service, profile, list } = setup([{ items: [item(2)] }]);
    profile.set(null);
    await settle();
    expect(service.count()).toBe(0);
    expect(list).not.toHaveBeenCalledWith({ userId: null });
  });

  it('reloads when a cart is changed anywhere, and ignores other collections', async () => {
    const { list } = setup([{ items: [item(1)] }]);
    await settle();
    const callsBefore = list.mock.calls.length;
    dataChanges.next('products');
    await settle();
    expect(list.mock.calls.length).toBe(callsBefore);
    dataChanges.next('carts');
    await settle();
    expect(list.mock.calls.length).toBe(callsBefore + 1);
  });
});
