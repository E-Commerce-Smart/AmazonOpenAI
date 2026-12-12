// Module #32   |   Owner: Alaa   |   URL: /modules/aramex-shipping?order=<orderId>
// The tracking page of one order. The customer follows the parcel; the company of the order (or an admin) moves it one step.
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PageHeaderComponent } from '@shared/ui';
import { AramexCarrierService } from './aramex-carrier.service';
import { STEP_LABELS, canManageShipment, canViewShipment, nextStatus } from './aramex-shipping.logic';
import { ShipmentTrackingComponent } from './components/shipment-tracking.component';

const LOAD_ERROR = 'We could not load this order. Please try again.';
const MOVE_ERROR = 'We could not save the new status. Please try again.';

@Component({
  selector: 'app-aramex-shipping-page',
  imports: [RouterLink, PageHeaderComponent, ShipmentTrackingComponent],
  template: `
    <section class="page">
      <app-page-header title="Track your parcel" subtitle="Aramex delivery" />
      @if (isNotAllowed()) {
        <p role="alert">You cannot see this shipment.</p>
      } @else {
        <app-shipment-tracking [order]="order()" [isLoading]="isLoading()" [error]="loadError()" (retry)="load()" />
      }
      @if (nextLabel(); as label) {
        <button type="button" class="move" [disabled]="isMoving()" (click)="moveForward()">Mark as: {{ label }}</button>
      }
      @if (moveError()) { <p role="alert" class="problem">{{ moveError() }}</p> }
      <a routerLink="/">Back to the shop</a>
    </section>
  `,
  styles: `
    .page { max-inline-size: 50rem; margin: 2rem auto; display: grid; gap: var(--space-3); padding-inline: var(--space-3); }
    .problem { color: var(--c-danger); }
    .move { justify-self: start; border-radius: var(--radius-pill); font-weight: 600; padding: 0.5rem 1.2rem; background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class AramexShippingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly carrier = inject(AramexCarrierService);

  readonly order = signal<Order | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isMoving = signal(false);
  readonly moveError = signal<string | null>(null);

  readonly isNotAllowed = computed(() => {
    const order = this.order();
    const user = this.auth.profile();
    return order !== null && user !== null && !canViewShipment(order, user);
  });

  /** The text of the button for the company: the next step, only for people who may move the parcel. */
  readonly nextLabel = computed(() => {
    const order = this.order();
    const user = this.auth.profile();
    if (!order?.shipping || !user || !canManageShipment(order, user)) return null;
    const status = nextStatus(order.shipping.status);
    return status === null ? null : STEP_LABELS[status];
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const orderId = this.route.snapshot.queryParamMap.get('order');
      this.order.set(orderId ? await firstValueFrom(this.ordersRepository.get(orderId)) : null);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async moveForward(): Promise<void> {
    const order = this.order();
    const user = this.auth.profile();
    if (!order || !user || !canManageShipment(order, user)) return;
    this.isMoving.set(true);
    this.moveError.set(null);
    try {
      const moved = await this.carrier.advance(order, user.id);
      if (moved) this.order.set({ ...order, shipping: moved });
    } catch {
      this.moveError.set(MOVE_ERROR);
    } finally {
      this.isMoving.set(false);
    }
  }
}
