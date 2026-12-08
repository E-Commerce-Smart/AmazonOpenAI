// GENERATED from team/entities/carts.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.

/** Shopping cart — One cart per user. Lines are either "buy" or "rent" (rent lines carry dates). Prices are snapshots; re-validate at checkout. */
export interface Cart {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  eventId?: string; // link the purchase to an event
  items: Array<{
    lineId: string;
    itemType: 'product' | 'service';
    itemId: string;
    companyId: string;
    mode: 'buy' | 'rent';
    quantity: number;
    rentStart?: string;
    rentEnd?: string;
    unitPriceSnapshot: number;
    nameSnapshot: string;
    imageSnapshot: string;
  }>;
}

/** Payload for creating a Cart (id and timestamps are added for you). */
export type NewCart = Omit<Cart, 'id' | 'createdAt' | 'updatedAt'>;
