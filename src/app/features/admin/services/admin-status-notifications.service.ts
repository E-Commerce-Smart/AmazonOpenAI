import { Injectable, inject } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import type { Booking } from '@data/models/booking.model';

type StatusRecord = { id: string; userId: string; status: string };
type TransactionType = 'order' | 'rental' | 'booking';
export function transactionStatusText(type: TransactionType, number: string, status: string) {
  return { title: type[0].toUpperCase() + type.slice(1) + ' update', body: `Your ${type} ${number} is now ${status}.` };
}

@Injectable({ providedIn: 'root' })
export class AdminStatusNotificationsService {
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  // Call only after the repository update succeeds, using its returned record.
  orderChanged(before: Pick<Order, 'status'>, after: Pick<Order, 'id' | 'userId' | 'orderNo' | 'status'>): Promise<boolean> {
    return this.changed('order', before.status, after, after.orderNo, '/shop/orders/' + after.id);
  }
  rentalChanged(before: Pick<Rental, 'status'>, after: Pick<Rental, 'id' | 'userId' | 'rentalNo' | 'status'>): Promise<boolean> {
    return this.changed('rental', before.status, after, after.rentalNo, '/rentals/' + after.id);
  }
  bookingChanged(before: Pick<Booking, 'status'>, after: Pick<Booking, 'id' | 'userId' | 'bookingNo' | 'status'>): Promise<boolean> {
    return this.changed('booking', before.status, after, after.bookingNo, '/bookings');
  }
  private async changed(type: TransactionType, previousStatus: string, after: StatusRecord, number: string, link: string): Promise<boolean> {
    const actorId = this.auth.profile()?.id;
    if (!actorId || !after.userId || after.userId === actorId || previousStatus === after.status) return false;
    const text = transactionStatusText(type, number, after.status);
    return this.notifications.notify(after.userId, type, text.title, text.body, link);
  }
}
