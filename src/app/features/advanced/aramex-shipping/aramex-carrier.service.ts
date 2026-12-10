// Module #32 — the MOCK carrier. It is the only place that "talks to Aramex": a real Aramex API can replace the
// body of advance() later and the screens stay the same. No real call and no keys here.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { nextStatus, statusMessage, trackingLink, type Shipment } from './aramex-shipping.logic';

@Injectable({ providedIn: 'root' })
export class AramexCarrierService {
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly notifications = inject(NotificationService);

  /**
   * Moves the shipment one step (created > picked-up > ... > delivered) and tells the customer.
   * Returns the new shipment, or null when there is nothing to move. Throws when the order cannot be saved.
   */
  async advance(order: Order, actorId: string): Promise<Shipment | null> {
    const shipping = order.shipping;
    if (!shipping) return null;
    const status = nextStatus(shipping.status);
    if (status === null) return null;

    const moved: Shipment = { ...shipping, status };
    await firstValueFrom(this.ordersRepository.update(order.id, { shipping: moved }));

    // Told only after the save worked; notify() never throws and the person who clicked is not told about their own click.
    if (order.userId !== actorId) {
      const message = statusMessage({ ...order, shipping: moved }, status);
      await this.notifications.notify(order.userId, 'order', message.title, message.body, trackingLink(order));
    }
    return moved;
  }
}
