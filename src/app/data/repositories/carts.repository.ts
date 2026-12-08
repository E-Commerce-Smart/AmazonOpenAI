// GENERATED from team/entities/carts.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Cart } from '../models/cart.model';

/** Read/write the "carts" collection:  private repo = inject(CartsRepository);  */
@Injectable({ providedIn: 'root' })
export class CartsRepository extends MockApiRepository<Cart> {
  protected readonly collection = 'carts';
}
