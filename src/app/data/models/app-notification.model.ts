// GENERATED from team/entities/notifications.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.

/** Notification — In-app notifications / reminders created by the system when statuses change. */
export interface AppNotification {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  type: 'booking' | 'order' | 'rental' | 'payment' | 'quote' | 'reminder' | 'system';
  title: string;
  body: string;
  link?: string; // in-app route e.g. /rentals/12
  read: boolean;
  readAt?: string;
}

/** Payload for creating a AppNotification (id and timestamps are added for you). */
export type NewAppNotification = Omit<AppNotification, 'id' | 'createdAt' | 'updatedAt'>;
