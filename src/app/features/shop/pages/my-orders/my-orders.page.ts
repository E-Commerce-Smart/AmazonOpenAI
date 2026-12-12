// Page #34   |   Owner: Wadea   |   URL: /shop/orders
// The purchase history of the user: filter by status, pay a pending order, open the details.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { DataStateComponent, PaginationComponent, StatusBadgeComponent, pageSlice, statusTone } from '@shared/ui';
import { ORDER_FILTERS, canPayNow, dayOf, filterOrders, type OrderFilter } from '../../services/my-orders.logic';

const PAGE_SIZE = 10;
const MAX_THUMBS = 3; // how many product pictures one order card shows
const LOAD_ERROR = 'We could not load your orders. Please try again.';

@Component({
  selector: 'app-my-orders-page',
  imports: [DecimalPipe, RouterLink, DataStateComponent, PaginationComponent, StatusBadgeComponent],
  styleUrl: './my-orders.page.scss',
  template: `
    <section class="page">
      <header class="head">
        <div>
          <p class="v-eyebrow">Purchases</p>
          <h1 class="v-title">My orders</h1>
          <p class="v-subtitle">Everything you bought and where it is now.</p>
        </div>
        <p class="summary">
          <strong>{{ orders().length }}</strong>
          <span>{{ orders().length === 1 ? 'order' : 'orders' }} in total</span>
        </p>
      </header>

      <nav class="filters" aria-label="Filter orders by status">
        @for (option of filters; track option) {
          <button type="button" class="v-chip" [class.is-active]="filter() === option" [attr.aria-pressed]="filter() === option" (click)="chooseFilter(option)">
            {{ option }}
            <span class="count">{{ countFor(option) }}</span>
          </button>
        }
      </nav>

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="visibleOrders().length === 0"
        emptyTitle="No orders here"
        emptyMessage="Orders that match this filter will appear here."
        (retry)="load()"
      >
        <ul class="list">
          @for (order of pageOrders(); track order.id) {
            <li>
              <article class="order" [class]="toneOf(order.status)">
                <div class="thumbs" aria-hidden="true">
                  @for (item of order.items.slice(0, maxThumbs); track $index) {
                    @if (item.imageUrl) {
                      <img [src]="item.imageUrl" alt="" loading="lazy" />
                    } @else {
                      <span class="placeholder">{{ (item.name || '?').charAt(0) }}</span>
                    }
                  }
                  @if (order.items.length > maxThumbs) {
                    <span class="more">+{{ order.items.length - maxThumbs }}</span>
                  }
                </div>

                <div class="info">
                  <h2><a class="number" [routerLink]="['/shop/orders', order.id]">{{ order.orderNo }}</a></h2>
                  <p class="meta">{{ dayOf(order.createdAt) }} · {{ order.items.length }} item(s)</p>
                </div>

                <p class="total">
                  <span class="label">Total</span>
                  <strong>{{ order.totals.total | number: '1.2-3' }} <small>{{ order.totals.currency }}</small></strong>
                </p>

                <div class="side">
                  <app-status-badge [status]="order.status" />
                  @if (canPayNow(order)) {
                    <a class="v-btn v-btn-gold pay" [routerLink]="['/shop/payment']" [queryParams]="{ order: order.id }">Pay now</a>
                  }
                </div>
              </article>
            </li>
          }
        </ul>
        <app-pagination [total]="visibleOrders().length" [pageSize]="pageSize" [(page)]="page" />
      </app-data-state>
    </section>
  `,
})
export class MyOrdersPage {
  private readonly auth = inject(AuthService);
  private readonly ordersRepository = inject(OrdersRepository);

  readonly filters = ORDER_FILTERS;
  readonly pageSize = PAGE_SIZE;
  readonly maxThumbs = MAX_THUMBS;
  // The template calls these plain functions directly.
  readonly canPayNow = canPayNow;
  readonly dayOf = dayOf;
  readonly toneOf = statusTone;

  readonly orders = signal<Order[]>([]);
  readonly filter = signal<OrderFilter>('all');
  readonly page = signal(1);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);

  readonly visibleOrders = computed(() => filterOrders(this.orders(), this.filter()));
  readonly pageOrders = computed(() => pageSlice(this.visibleOrders(), this.page(), PAGE_SIZE));

  /** How many orders each filter button would show (the number next to its name). */
  countFor(option: OrderFilter): number {
    return filterOrders(this.orders(), option).length;
  }

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id ?? '';
      // Only the orders of the current user are asked for.
      this.orders.set((await firstValueFrom(this.ordersRepository.list({ userId }))) ?? []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  chooseFilter(option: OrderFilter): void {
    this.filter.set(option);
    this.page.set(1);
  }
}
