import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { AiRun } from '../models/ai-run.model';

/** Read/write the "aiRuns" collection:  private repo = inject(AiRunsRepository);  */
@Injectable({ providedIn: 'root' })
export class AiRunsRepository extends MockApiRepository<AiRun> {
  protected readonly collection = 'aiRuns';
}
