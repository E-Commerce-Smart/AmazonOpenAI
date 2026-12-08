// GENERATED from team/entities/siteContent.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Site content — Admin-editable content blocks: FAQs, banners, offers, static page text. */
export interface SiteContent {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  kind: 'faq' | 'banner' | 'offer' | 'page';
  key: string;
  title: string;
  body: string;
  imageUrl?: string;
  link?: string;
  locale: 'en' | 'ar';
  sortOrder: number;
  isActive: boolean;
  validUntil?: string;
}

/** Payload for creating a SiteContent (id and timestamps are added for you). */
export type NewSiteContent = Omit<SiteContent, 'id' | 'createdAt' | 'updatedAt'>;
