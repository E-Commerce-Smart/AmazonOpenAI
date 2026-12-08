// GENERATED from team/entities/users.json — DO NOT EDIT BY HAND.
// Owner: Eyad (eyad). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { User } from '../models/user.model';

/** Read/write the "users" collection:  private repo = inject(UsersRepository);  */
@Injectable({ providedIn: 'root' })
export class UsersRepository extends MockApiRepository<User> {
  protected readonly collection = 'users';
}
