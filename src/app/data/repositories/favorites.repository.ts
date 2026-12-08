// GENERATED from team/entities/favorites.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Favorite } from '../models/favorite.model';

/** Read/write the "favorites" collection:  private repo = inject(FavoritesRepository);  */
@Injectable({ providedIn: 'root' })
export class FavoritesRepository extends MockApiRepository<Favorite> {
  protected readonly collection = 'favorites';
}
