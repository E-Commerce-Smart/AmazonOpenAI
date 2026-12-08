// GENERATED from team/entities/contactMessages.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { ContactMessage } from '../models/contact-message.model';

/** Read/write the "contactMessages" collection:  private repo = inject(ContactMessagesRepository);  */
@Injectable({ providedIn: 'root' })
export class ContactMessagesRepository extends MockApiRepository<ContactMessage> {
  protected readonly collection = 'contactMessages';
}
