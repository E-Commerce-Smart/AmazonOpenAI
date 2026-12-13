import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Payment } from '../models/payment.model';

/** Read/write the "payments" collection:  private repo = inject(PaymentsRepository);  */
@Injectable({ providedIn: 'root' })
export class PaymentsRepository extends MockApiRepository<Payment> {
  protected readonly collection = 'payments';
}
