import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Cart } from '../models/cart.model';

/** Read/write the "carts" collection:  private repo = inject(CartsRepository);  */
@Injectable({ providedIn: 'root' })
export class CartsRepository extends MockApiRepository<Cart> {
  protected readonly collection = 'carts';
}
