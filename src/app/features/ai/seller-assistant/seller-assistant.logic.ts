// Module #9 AI Seller Assistant — the rules (no Angular, easy to unit test).
// The AI only writes the text of a listing. The category must be a REAL category, the product is always created as a
// 'draft' and the company decides every field before anything is saved.
import type { Category } from '@data/models/category.model';
import type { Company } from '@data/models/company.model';
import type { NewProduct, Product } from '@data/models/product.model';

export type OfferType = Product['offerType'];
export type Condition = Product['condition'];
export type Specification = Product['specifications'][number];

export const OFFER_TYPES: OfferType[] = ['sale', 'rent', 'both'];
export const CONDITIONS: Condition[] = ['new', 'like-new', 'good', 'fair'];
export const LISTING_CURRENCY = 'JOD';
/** A new listing is open for booking for this many days from today (the company can change it later). */
const AVAILABLE_DAYS = 365;
const MS_PER_DAY = 86_400_000;
const MAX_SPECS = 12;
const MAX_KEYWORDS = 12;

/** What the company sees and edits in the form. Texts are plain strings so the form stays simple. */
export interface ListingValues {
  name: string;
  description: string;
  categoryId: string;
  keywordsText: string;
  specsText: string;
  offerType: OfferType;
  salePrice: number | null;
  rentPriceDaily: number | null;
  quantityTotal: number | null;
  condition: Condition;
  city: string;
}

/** What the AI wrote, already checked by the prompt file. */
export interface ListingAnswer {
  name: string;
  description: string;
  categoryGuess: string;
  keywords: string[];
  specs: Specification[];
  /** A starting price idea in JOD. The company decides the real price. null when the AI has no idea. */
  priceSuggestion: number | null;
}

export function emptyListing(city = ''): ListingValues {
  return { name: '', description: '', categoryId: '', keywordsText: '', specsText: '', offerType: 'sale', salePrice: null, rentPriceDaily: null, quantityTotal: 1, condition: 'new', city };
}

const normalize = (text: string): string => text.trim().toLowerCase();

/** Only the active product categories can be chosen. */
export function productCategories(categories: Category[]): Category[] {
  return categories.filter((category) => category.type === 'product' && category.isActive);
}

/**
 * Finds the real category the AI meant. An exact name or slug wins; then a name that contains the guess (or the other
 * way round). Returns null when nothing fits, so the company chooses and we never invent a category id.
 */
export function matchCategory(guess: string, categories: Category[]): Category | null {
  const wanted = normalize(guess);
  if (wanted === '') return null;
  const options = productCategories(categories);
  const exact = options.find((category) => normalize(category.name) === wanted || normalize(category.slug) === wanted);
  if (exact) return exact;
  return options.find((category) => normalize(category.name).includes(wanted) || wanted.includes(normalize(category.name))) ?? null;
}

/** "Color: Gold" lines become specifications. Lines without a colon, or with an empty side, are skipped. */
export function parseSpecs(text: string): Specification[] {
  return text
    .split('\n')
    .map((line) => {
      const colon = line.indexOf(':');
      return colon < 0 ? null : { label: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() };
    })
    .filter((spec): spec is Specification => spec !== null && spec.label !== '' && spec.value !== '')
    .slice(0, MAX_SPECS);
}

export function specsToText(specs: Specification[]): string {
  return specs.map((spec) => `${spec.label}: ${spec.value}`).join('\n');
}

/** "chair, gold ,chair" becomes ["chair", "gold"]: trimmed, no empty words, no repeats. */
export function parseKeywords(text: string): string[] {
  const words = text.split(',').map((word) => word.trim()).filter((word) => word !== '');
  return [...new Set(words)].slice(0, MAX_KEYWORDS);
}

export function priceNeeds(offerType: OfferType): { sale: boolean; rent: boolean } {
  return { sale: offerType !== 'rent', rent: offerType !== 'sale' };
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;
const dayText = (date: Date): string => date.toISOString().slice(0, 10);

/** The product to create. It is ALWAYS a draft with no pictures: the company reviews it and adds pictures before publishing. */
export function newDraftProduct(values: ListingValues, company: Company, today: Date): NewProduct {
  const needs = priceNeeds(values.offerType);
  return {
    companyId: company.id,
    company: { name: company.name, logoUrl: company.logoUrl },
    categoryId: values.categoryId,
    name: values.name.trim(),
    description: values.description.trim(),
    images: [],
    condition: values.condition,
    specifications: parseSpecs(values.specsText),
    offerType: values.offerType,
    ...(needs.sale && values.salePrice !== null ? { salePrice: round3(values.salePrice) } : {}),
    ...(needs.rent && values.rentPriceDaily !== null ? { rentPriceDaily: round3(values.rentPriceDaily) } : {}),
    currency: LISTING_CURRENCY,
    quantity: { total: values.quantityTotal ?? 1, sold: 0 },
    availability: { from: dayText(today), to: dayText(new Date(today.getTime() + AVAILABLE_DAYS * MS_PER_DAY)) },
    location: { city: values.city.trim() },
    tags: parseKeywords(values.keywordsText),
    rating: { average: 0, count: 0 },
    status: 'draft',
    aiMeta: { generatedByAi: true },
  };
}

/** What changes when the company improves an existing product. The status, pictures, stock and sold units are not touched. */
export function listingChanges(values: ListingValues, current: Product): Partial<Product> {
  const needs = priceNeeds(values.offerType);
  return {
    categoryId: values.categoryId,
    name: values.name.trim(),
    description: values.description.trim(),
    condition: values.condition,
    specifications: parseSpecs(values.specsText),
    offerType: values.offerType,
    salePrice: needs.sale && values.salePrice !== null ? round3(values.salePrice) : current.salePrice,
    rentPriceDaily: needs.rent && values.rentPriceDaily !== null ? round3(values.rentPriceDaily) : current.rentPriceDaily,
    location: { city: values.city.trim() },
    tags: parseKeywords(values.keywordsText),
  };
}

/** The values of an existing product, to show it in the form. */
export function valuesOfProduct(product: Product): ListingValues {
  return {
    name: product.name,
    description: product.description,
    categoryId: product.categoryId,
    keywordsText: (product.tags ?? []).join(', '),
    specsText: specsToText(product.specifications ?? []),
    offerType: product.offerType,
    salePrice: product.salePrice ?? null,
    rentPriceDaily: product.rentPriceDaily ?? null,
    quantityTotal: product.quantity.total,
    condition: product.condition,
    city: product.location?.city ?? '',
  };
}

/** The text a company can copy to use somewhere else. */
export function copyTextOf(values: ListingValues): string {
  const lines = [values.name.trim(), '', values.description.trim()];
  const keywords = parseKeywords(values.keywordsText);
  if (keywords.length > 0) lines.push('', `Keywords: ${keywords.join(', ')}`);
  const specs = specsToText(parseSpecs(values.specsText));
  if (specs !== '') lines.push('', specs);
  return lines.join('\n');
}

/**
 * Puts the AI's text in the form. The real category is looked up (never invented). A price the company already has is kept:
 * the AI's price only fills an empty field.
 */
export function valuesFromAnswer(base: ListingValues, answer: ListingAnswer, categories: Category[]): { values: ListingValues; isCategoryFound: boolean } {
  const category = matchCategory(answer.categoryGuess, categories);
  const values: ListingValues = {
    ...base,
    name: answer.name,
    description: answer.description,
    categoryId: category?.id ?? base.categoryId,
    keywordsText: answer.keywords.join(', '),
    specsText: specsToText(answer.specs),
    salePrice: base.salePrice ?? answer.priceSuggestion,
  };
  return { values, isCategoryFound: category !== null || base.categoryId !== '' };
}
