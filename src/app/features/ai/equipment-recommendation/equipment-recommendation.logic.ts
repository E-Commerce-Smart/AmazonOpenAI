import type { AiSuggestedItem } from '@core/ai';
import type { Product } from '@data/models/product.model';
import type { RecommendationOutput } from './equipment-recommendation.prompt';

export interface EquipmentRecommendation {
  product: Product;
  quantity: number;
  available: number;
  reason: string;
  score: number;
}

const IGNORED_WORDS = new Set(['and', 'for', 'the', 'with', 'event', 'equipment', 'rental', 'sale']);

export function estimateQuantity(product: Product, guests: number): number {
  const tags = Array.isArray(product.tags) ? product.tags : [];
  const text = `${product.name} ${tags.join(' ')}`.toLowerCase();
  const guestCount = Math.max(1, Math.floor(guests));
  if (/chair|seat|plate|cutlery|linen|napkin|glass|cup|tableware/.test(text)) return guestCount;
  if (/table/.test(text)) return Math.ceil(guestCount / 8);
  return 1;
}

export function matchEquipment(
  suggestions: RecommendationOutput['items'],
  products: Product[],
  catalogItems: AiSuggestedItem[],
  guests: number,
): EquipmentRecommendation[] {
  const publishedProducts = products.filter((product) => product.status === 'published');
  const catalogRanks = new Map(
    catalogItems
      .filter((item) => item.type === 'product')
      .map((item) => [item.id, item]),
  );
  const scored = publishedProducts.map((product) => {
    // Firebase omits empty arrays, so older or untagged product rows can have no `tags` field.
    const tags = Array.isArray(product.tags) ? product.tags : [];
    const productText = normalize(`${product.name} ${tags.join(' ')} ${product.description ?? ''}`);
    const matchingSuggestion = suggestions
      .map((suggestion) => {
        const query = normalize(suggestion.query);
        const words = query.split(' ').filter((word) => word.length > 2 && !IGNORED_WORDS.has(word));
        const matches = words.filter((word) => productText.includes(word)).length;
        const exact = query.length > 2 && productText.includes(query) ? 4 : 0;
        return { suggestion, score: exact + matches };
      })
      .sort((left, right) => right.score - left.score)[0];
    const verifiedCatalogItem = catalogRanks.get(product.id);
    const score = (verifiedCatalogItem ? 20 : 0) + (matchingSuggestion?.score ?? 0);
    return { product, score, matchingSuggestion, verifiedCatalogItem };
  });

  return scored
    .filter((row) => row.score > 0)
    .sort((left, right) => right.score - left.score || right.product.rating.average - left.product.rating.average)
    .slice(0, 12)
    .map(({ product, score, matchingSuggestion, verifiedCatalogItem }) => ({
      product,
      quantity: estimateQuantity(product, guests),
      available: Math.max(0, product.quantity.total - product.quantity.sold),
      reason: verifiedCatalogItem?.reason || matchingSuggestion?.suggestion.why || 'Matches the event equipment request.',
      score,
    }));
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => word.endsWith('ies') && word.length > 4 ? `${word.slice(0, -3)}y` : word.endsWith('s') && !word.endsWith('ss') && word.length > 3 ? word.slice(0, -1) : word)
    .join(' ');
}
