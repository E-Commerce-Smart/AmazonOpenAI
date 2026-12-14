import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Category } from '../models/category.model';

/** Read/write the "categories" collection:  private repo = inject(CategoriesRepository);  */
@Injectable({ providedIn: 'root' })
export class CategoriesRepository extends MockApiRepository<Category> {
  protected readonly collection = 'categories';
}
