// GENERATED from team/entities/bookings.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.

/** Service / venue / catering booking — One collection for all booking requests. `kind` + `refId` say what was booked. */
export interface Booking {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  bookingNo: string;
  kind: 'service' | 'venue' | 'catering';
  refId: string; // serviceId, venueId or cateringId depending on kind
  refName: string;
  companyId: string;
  companyName?: string; // company name saved with the request so customer history stays readable
  userId: string;
  eventId?: string;
  packageId?: string;
  eventType: string;
  date: string;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  quantity?: number; // billable hours or days for hourly and daily service requests
  quantityUnit?: 'hours' | 'days';
  guests: number;
  location?: {
    address: string;
    city: string;
  };
  notes: string;
  price: {
    total: number;
    currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
    depositAmount?: number;
  };
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'completed';
  rejectionReason?: string;
  statusHistory: Array<{
    status: string;
    at: string;
    byUserId: string;
  }>;
}

/** Payload for creating a Booking (id and timestamps are added for you). */
export type NewBooking = Omit<Booking, 'id' | 'createdAt' | 'updatedAt'>;
