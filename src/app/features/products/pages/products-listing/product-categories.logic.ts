import type { Category } from '@data/models/category.model';
import type { Product } from '@data/models/product.model';

export const PRODUCT_CATEGORY_OPTIONS = [
  { slug: 'furniture-venue-setup-equipment', name: 'Furniture & Venue Setup Equipment' },
  { slug: 'sound-lighting-equipment', name: 'Sound & Lighting Equipment' },
  { slug: 'screens-display-devices', name: 'Screens & Display Devices' },
  { slug: 'stages-platforms-exhibition-equipment', name: 'Stages, Platforms & Exhibition Equipment' },
  { slug: 'decoration-styling-equipment', name: 'Decoration & Styling Equipment' },
  { slug: 'photography-documentation-equipment', name: 'Photography & Documentation Equipment' },
  { slug: 'other-equipment-supplies', name: 'Other Equipment & Supplies' },
] as const;

export type ProductCategorySlug = (typeof PRODUCT_CATEGORY_OPTIONS)[number]['slug'];

const CATEGORY_ALIASES: Record<string, ProductCategorySlug> = {
  'furniture venue setup equipment': 'furniture-venue-setup-equipment',
  'furniture venue setup': 'furniture-venue-setup-equipment',
  'furniture seating': 'furniture-venue-setup-equipment',
  'sound lighting': 'sound-lighting-equipment',
  'sound lighting equipment': 'sound-lighting-equipment',
  'lighting sound': 'sound-lighting-equipment',
  'lighting sound equipment': 'sound-lighting-equipment',
  'screens display devices': 'screens-display-devices',
  'stages platforms exhibition equipment': 'stages-platforms-exhibition-equipment',
  'decoration styling equipment': 'decoration-styling-equipment',
  'decor flowers': 'decoration-styling-equipment',
  'photography documentation equipment': 'photography-documentation-equipment',
  'photography video': 'photography-documentation-equipment',
  'other equipment supplies': 'other-equipment-supplies',
  'tents outdoor': 'other-equipment-supplies',
  'tableware linen': 'other-equipment-supplies',
};

function normalizeCategoryName(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function productMentionsDisplayEquipment(product: Product): boolean {
  const specifications = product.specifications.map((item) => item.label + ' ' + item.value);
  const productText = [product.name, product.description, ...product.tags, ...specifications]
    .join(' ')
    .toLowerCase();

  return /\b(screen|display|projector|monitor|led|television|tv)\b/.test(productText);
}

export function getProductCategorySlug(
  category: Category | undefined,
  product: Product,
): ProductCategorySlug | null {
  if (!category || category.type !== 'product' || !category.isActive) return null;

  const categoryName = normalizeCategoryName(category.name);
  const categorySlug = normalizeCategoryName(category.slug);
  if (categoryName === 'stages and screens' || categorySlug === 'stages screens') {
    return productMentionsDisplayEquipment(product)
      ? 'screens-display-devices'
      : 'stages-platforms-exhibition-equipment';
  }

  return (
    CATEGORY_ALIASES[categoryName] ??
    CATEGORY_ALIASES[categorySlug] ??
    'other-equipment-supplies'
  );
}

export function productMatchesCategory(
  product: Product,
  categories: Category[],
  selectedCategory: string,
): boolean {
  if (!selectedCategory) return true;
  if (product.categoryId === selectedCategory) return true;

  const category = categories.find((item) => item.id === product.categoryId);
  return getProductCategorySlug(category, product) === selectedCategory;
}
