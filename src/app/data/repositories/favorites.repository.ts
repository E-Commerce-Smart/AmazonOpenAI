import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Favorite } from '../models/favorite.model';

/** Read/write the "favorites" collection:  private repo = inject(FavoritesRepository);  */
@Injectable({ providedIn: 'root' })
export class FavoritesRepository extends MockApiRepository<Favorite> {
  protected readonly collection = 'favorites';
}
