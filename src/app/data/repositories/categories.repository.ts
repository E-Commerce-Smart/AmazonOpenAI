// GENERATED from team/entities/categories.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Category } from '../models/category.model';

/** Read/write the "categories" collection:  private repo = inject(CategoriesRepository);  */
@Injectable({ providedIn: 'root' })
export class CategoriesRepository extends MockApiRepository<Category> {
  protected readonly collection = 'categories';
}
