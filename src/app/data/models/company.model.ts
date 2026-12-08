// GENERATED from team/entities/companies.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Company / service provider — Public business profile of an equipment owner, service provider, venue or caterer. Owned by a user (role company/provider). */
export interface Company {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  ownerUserId: string;
  name: string;
  slug: string;
  kinds: Array<'equipment' | 'service' | 'venue' | 'catering'>;
  logoUrl: string;
  coverUrl: string;
  description: string;
  businessType: string;
  location: {
    city: string;
    address: string;
    lat?: number;
    lng?: number;
  };
  contact: {
    phone: string;
    email: string;
    website?: string;
  };
  gallery: Array<{
    url: string;
    caption?: string;
  }>;
  rating: {
    average: number; // 0-5
    count: number;
  };
  stats: {
    productCount: number;
    serviceCount: number;
  };
  score?: {
    overall: number; // 0-100
    punctuality: number;
    quality: number;
    pricingTransparency: number;
    completionRate: number;
  };
  status: 'pending' | 'approved' | 'suspended' | 'rejected';
  approvedAt?: string;
}

/** Payload for creating a Company (id and timestamps are added for you). */
export type NewCompany = Omit<Company, 'id' | 'createdAt' | 'updatedAt'>;
