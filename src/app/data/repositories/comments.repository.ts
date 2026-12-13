import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Comment } from '../models/comment.model';

/** Read/write the "comments" collection:  private repo = inject(CommentsRepository);  */
@Injectable({ providedIn: 'root' })
export class CommentsRepository extends MockApiRepository<Comment> {
  protected readonly collection = 'comments';
}
