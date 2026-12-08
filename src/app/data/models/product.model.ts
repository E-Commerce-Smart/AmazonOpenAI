// GENERATED from team/entities/products.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Product / equipment — Equipment listed for sale, rent or both by a company. */
export interface Product {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  companyId: string;
  company: {
    name: string;
    logoUrl: string;
  };
  categoryId: string;
  name: string;
  description: string;
  images: string[];
  condition: 'new' | 'like-new' | 'good' | 'fair';
  specifications: Array<{
    label: string;
    value: string;
  }>;
  offerType: 'sale' | 'rent' | 'both';
  salePrice?: number; // JOD, plain number
  rentPriceDaily?: number; // JOD, plain number
  rentPriceWeekly?: number;
  currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  quantity: {
    total: number;
    sold: number;
  };
  rentalTerms?: {
    minDays: number;
    maxDays: number;
    depositAmount: number;
    deliveryFee: number;
    lateFeePerDay: number;
    earlyReturnPolicy: 'no-refund' | 'prorated' | 'full-refund';
    cancellationPolicy: string;
  };
  availability: {
    from: string;
    to: string;
    blockedDates?: string[]; // already-booked / unavailable days
  };
  location: {
    city: string;
  };
  tags: string[];
  rating: {
    average: number; // 0-5
    count: number;
  };
  status: 'draft' | 'pending-review' | 'published' | 'hidden' | 'rejected';
  aiMeta?: {
    generatedByAi: boolean;
    conditionScore?: number; // 0-100
  };
}

/** Payload for creating a Product (id and timestamps are added for you). */
export type NewProduct = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;
