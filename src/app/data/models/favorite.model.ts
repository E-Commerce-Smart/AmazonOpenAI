// GENERATED from team/entities/favorites.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Wishlist item — One row per saved item (not an array on the user) so toggling is a simple create/delete. */
export interface Favorite {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  itemType: 'product' | 'service' | 'venue' | 'catering' | 'company';
  itemId: string;
}

/** Payload for creating a Favorite (id and timestamps are added for you). */
export type NewFavorite = Omit<Favorite, 'id' | 'createdAt' | 'updatedAt'>;
