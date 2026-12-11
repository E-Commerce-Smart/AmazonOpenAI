// Page #34   |   Owner: Wadea   |   URL: /shop/orders
// The purchase history of the user: filter by status, pay a pending order, open the details.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';
import { ORDER_FILTERS, canPayNow, dayOf, filterOrders, type OrderFilter } from '../../services/my-orders.logic';

const PAGE_SIZE = 10;
const LOAD_ERROR = 'We could not load your orders. Please try again.';

@Component({
  selector: 'app-my-orders-page',
  imports: [DecimalPipe, RouterLink, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="My orders" subtitle="Everything you bought and where it is now." />

      <nav class="filters" aria-label="Filter orders by status">
        @for (option of filters; track option) {
          <button type="button" [class.selected]="filter() === option" [attr.aria-pressed]="filter() === option" (click)="chooseFilter(option)">
            {{ option }}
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
        @for (order of pageOrders(); track order.id) {
          <article class="order">
            <div>
              <h2><a [routerLink]="['/shop/orders', order.id]">{{ order.orderNo }}</a></h2>
              <p class="small">{{ dayOf(order.createdAt) }} · {{ order.items.length }} item(s)</p>
              <p>Total {{ order.totals.total | number: '1.2-3' }} {{ order.totals.currency }}</p>
            </div>
            <div class="side">
              <app-status-badge [status]="order.status" />
              @if (canPayNow(order)) {
                <a class="pay" [routerLink]="['/shop/payment']" [queryParams]="{ order: order.id }">Pay now</a>
              }
            </div>
          </article>
        }
        <app-pagination [total]="visibleOrders().length" [pageSize]="pageSize" [(page)]="page" />
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: var(--width-content); margin: var(--space-4) auto; padding-inline: var(--gutter); }
    .filters { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-end: var(--space-3); }
    .filters button { text-transform: capitalize; }
    .filters button { border-radius: 999px; }
    .filters .selected { background: var(--c-neutral-bg); border-color: var(--c-neutral-bg); color: var(--c-accent); }
    .order { display: flex; justify-content: space-between; gap: var(--space-3); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); padding: var(--space-3) var(--space-4); margin-block-end: var(--space-2); }
    .order h2 { font-family: var(--font-heading); font-weight: 400; font-size: 1.1rem; margin: 0 0 var(--space-1); }
    .order p { margin: 0 0 var(--space-1); }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .side { display: grid; gap: var(--space-2); justify-items: end; align-content: start; }
  `,
})
export class MyOrdersPage {
  private readonly auth = inject(AuthService);
  private readonly ordersRepository = inject(OrdersRepository);

  readonly filters = ORDER_FILTERS;
  readonly pageSize = PAGE_SIZE;
  // The template calls these plain functions directly.
  readonly canPayNow = canPayNow;
  readonly dayOf = dayOf;

  readonly orders = signal<Order[]>([]);
  readonly filter = signal<OrderFilter>('all');
  readonly page = signal(1);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);

  readonly visibleOrders = computed(() => filterOrders(this.orders(), this.filter()));
  readonly pageOrders = computed(() => pageSlice(this.visibleOrders(), this.page(), PAGE_SIZE));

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
