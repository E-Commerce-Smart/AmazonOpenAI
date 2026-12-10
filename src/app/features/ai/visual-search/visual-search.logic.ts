import type { Product } from '@data/models/product.model';

const IGNORED_WORDS = new Set(['and', 'for', 'the', 'with', 'event', 'equipment', 'photo', 'product']);

export interface VisualProductMatch {
  product: Product;
  score: number;
  matchedTerms: string[];
}

export function imageValidationMessage(file: Pick<File, 'type' | 'size'>): string {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPEG, PNG or WebP image.';
  if (file.size <= 0) return 'The selected image is empty.';
  if (file.size > 10 * 1024 * 1024) return 'Choose an image smaller than 10 MB.';
  return '';
}

export function matchVisualProducts(queries: string[], products: Product[], verifiedIds: string[] = []): VisualProductMatch[] {
  const terms = [...new Set(queries.flatMap((query) => normalize(query).split(' ')))]
    .filter((term) => term.length > 2 && !IGNORED_WORDS.has(term));
  const ranked = products
    .filter((product) => product.status === 'published')
    .map((product) => {
      // Firebase may omit empty arrays and optional text fields from older product records.
      const tags = Array.isArray(product.tags) ? product.tags : [];
      const text = normalize(`${product.name} ${tags.join(' ')} ${product.description ?? ''}`);
      const matchedTerms = terms.filter((term) => text.includes(term));
      const exactQuery = queries.some((query) => text.includes(normalize(query))) ? 3 : 0;
      const verifiedMatch = verifiedIds.includes(product.id) ? 20 : 0;
      return { product, matchedTerms, score: matchedTerms.length + exactQuery + verifiedMatch };
    })
    .filter((match) => match.score > 0)
    .sort((left, right) => right.score - left.score || (right.product.rating?.average ?? 0) - (left.product.rating?.average ?? 0))
    .slice(0, 12);
  return ranked;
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
