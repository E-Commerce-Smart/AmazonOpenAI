// GENERATED from team/entities/contactMessages.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Contact form message — Messages sent from the Contact Us form. */
export interface ContactMessage {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'replied';
  userId?: string;
}

/** Payload for creating a ContactMessage (id and timestamps are added for you). */
export type NewContactMessage = Omit<ContactMessage, 'id' | 'createdAt' | 'updatedAt'>;
