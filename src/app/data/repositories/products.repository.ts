// GENERATED from team/entities/products.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Product } from '../models/product.model';

/** Read/write the "products" collection:  private repo = inject(ProductsRepository);  */
@Injectable({ providedIn: 'root' })
export class ProductsRepository extends MockApiRepository<Product> {
  protected readonly collection = 'products';
}
