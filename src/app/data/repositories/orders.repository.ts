// GENERATED from team/entities/orders.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Order } from '../models/order.model';

/** Read/write the "orders" collection:  private repo = inject(OrdersRepository);  */
@Injectable({ providedIn: 'root' })
export class OrdersRepository extends MockApiRepository<Order> {
  protected readonly collection = 'orders';
}
