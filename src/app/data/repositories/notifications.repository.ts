// GENERATED from team/entities/notifications.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { AppNotification } from '../models/app-notification.model';

/** Read/write the "notifications" collection:  private repo = inject(NotificationsRepository);  */
@Injectable({ providedIn: 'root' })
export class NotificationsRepository extends MockApiRepository<AppNotification> {
  protected readonly collection = 'notifications';
}
