import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Product } from '../models/product.model';

/** Read/write the "products" collection:  private repo = inject(ProductsRepository);  */
@Injectable({ providedIn: 'root' })
export class ProductsRepository extends MockApiRepository<Product> {
  protected readonly collection = 'products';
}
