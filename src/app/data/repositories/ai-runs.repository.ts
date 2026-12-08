// GENERATED from team/entities/aiRuns.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { AiRun } from '../models/ai-run.model';

/** Read/write the "aiRuns" collection:  private repo = inject(AiRunsRepository);  */
@Injectable({ providedIn: 'root' })
export class AiRunsRepository extends MockApiRepository<AiRun> {
  protected readonly collection = 'aiRuns';
}
