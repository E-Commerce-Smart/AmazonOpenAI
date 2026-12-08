// GENERATED from team/entities/reactions.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Reaction } from '../models/reaction.model';

/** Read/write the "reactions" collection:  private repo = inject(ReactionsRepository);  */
@Injectable({ providedIn: 'root' })
export class ReactionsRepository extends MockApiRepository<Reaction> {
  protected readonly collection = 'reactions';
}
