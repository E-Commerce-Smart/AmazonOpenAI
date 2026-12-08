// GENERATED from team/entities/categories.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Category — Categories for products, services, venues and catering (admin-managed). */
export interface Category {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  type: 'product' | 'service' | 'venue' | 'catering';
  name: string;
  nameAr?: string;
  slug: string;
  parentId?: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
}

/** Payload for creating a Category (id and timestamps are added for you). */
export type NewCategory = Omit<Category, 'id' | 'createdAt' | 'updatedAt'>;
