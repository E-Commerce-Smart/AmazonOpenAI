// Module #12 AI Package Builder — the rules and the maths, without Angular. The AI only picks items and quantities;
// the real items, prices, quantities and totals always come from here.
import type { Company } from '@data/models/company.model';
import type { NewEventPackage } from '@data/models/event-package.model';
import type { Product } from '@data/models/product.model';
import type { Service } from '@data/models/service.model';

export type ItemKind = 'product' | 'service';

/** The money of the platform. Items in other currencies are left out, so a package never mixes currencies. */
export const PACKAGE_CURRENCY = 'JOD';
export const MAX_DISCOUNT_PERCENT = 50;
/** How many items of the company are described to the AI (keeps the question short). */
export const MAX_CATALOG_ITEMS = 40;
const MAX_SERVICE_QUANTITY = 100;
/** The package is offered for events a little smaller and a little bigger than the one the company typed. */
const GUEST_RANGE_BELOW = 0.8;
const GUEST_RANGE_ABOVE = 1.2;

/** One thing the company sells that can go into a package. */
export interface CatalogEntry {
  kind: ItemKind;
  id: string;
  name: string;
  unitPrice: number;
  /** The most the package can hold of it. */
  maxQuantity: number;
  /** Services priced per person get one unit per guest. */
  isPerPerson: boolean;
}

/** One line of the package the company is editing. */
export interface PackageLine {
  kind: ItemKind;
  id: string;
  name: string;
  unitPrice: number;
  quantity: number;
  maxQuantity: number;
}

/** What the AI answers for each item: only an id, a kind and a quantity. */
export interface SuggestedItem {
  id: string;
  kind: ItemKind;
  quantity: number;
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** For an event a day of rent is the price that fits; products that are only for sale use the sale price. */
function productPrice(product: Product): number {
  const canRent = product.offerType !== 'sale';
  const price = canRent && product.rentPriceDaily ? product.rentPriceDaily : product.salePrice;
  return price && price > 0 ? price : 0;
}

function entryOfProduct(product: Product): CatalogEntry | null {
  const available = product.quantity.total - product.quantity.sold;
  const unitPrice = productPrice(product);
  if (product.currency !== PACKAGE_CURRENCY || available < 1 || unitPrice === 0) return null;
  return { kind: 'product', id: product.id, name: product.name, unitPrice, maxQuantity: available, isPerPerson: false };
}

function entryOfService(service: Service): CatalogEntry | null {
  const { basePrice, currency, model } = service.pricing;
  if (currency !== PACKAGE_CURRENCY || basePrice <= 0) return null;
  return { kind: 'service', id: service.id, name: service.name, unitPrice: basePrice, maxQuantity: MAX_SERVICE_QUANTITY, isPerPerson: model === 'per-person' };
}

/** The items of THIS company that are published, have a price in JOD and (for products) are in stock. */
export function catalogOf(companyId: string, products: Product[], services: Service[]): CatalogEntry[] {
  const productEntries = products.filter((product) => product.companyId === companyId && product.status === 'published').map(entryOfProduct);
  const serviceEntries = services.filter((service) => service.companyId === companyId && service.status === 'published').map(entryOfService);
  return [...productEntries, ...serviceEntries].filter((entry): entry is CatalogEntry => entry !== null);
}

export interface BuiltLines {
  lines: PackageLine[];
  /** How many suggested items were thrown away (unknown id, wrong kind or repeated). */
  rejectedCount: number;
}

/** A quantity between 1 and the most the company has: a whole number, whatever the AI wrote. */
export function clampQuantity(value: number, maxQuantity: number): number {
  const whole = Number.isFinite(value) ? Math.floor(value) : 1;
  return Math.min(Math.max(whole, 1), Math.max(maxQuantity, 1));
}

/** Turns the answer of the AI into real lines. Unknown ids are rejected, so the AI can never invent an item. */
export function linesFromSuggestion(suggested: SuggestedItem[], catalog: CatalogEntry[], attendees: number): BuiltLines {
  const lines: PackageLine[] = [];
  let rejectedCount = 0;
  for (const item of suggested) {
    const entry = catalog.find((candidate) => candidate.id === item.id && candidate.kind === item.kind);
    const isRepeated = lines.some((line) => line.id === item.id && line.kind === item.kind);
    if (!entry || isRepeated) {
      rejectedCount++;
      continue;
    }
    const wanted = entry.isPerPerson ? attendees : item.quantity;
    lines.push({ kind: entry.kind, id: entry.id, name: entry.name, unitPrice: entry.unitPrice, quantity: clampQuantity(wanted, entry.maxQuantity), maxQuantity: entry.maxQuantity });
  }
  return { lines, rejectedCount };
}

export function lineTotal(line: PackageLine): number {
  return roundMoney(line.unitPrice * line.quantity);
}

export function subtotalOf(lines: PackageLine[]): number {
  return roundMoney(lines.reduce((sum, line) => sum + lineTotal(line), 0));
}

/** A discount that is not a number, or is outside 0 to 50, counts as 0 — the company never gets a surprise price. */
export function validDiscount(percent: number | null): number {
  if (percent === null || !Number.isFinite(percent) || percent < 0 || percent > MAX_DISCOUNT_PERCENT) return 0;
  return percent;
}

export function totalAfterDiscount(lines: PackageLine[], discountPercent: number | null): number {
  const subtotal = subtotalOf(lines);
  return roundMoney(subtotal - (subtotal * validDiscount(discountPercent)) / 100);
}

/** The compact list that is sent to the AI: ids, names and prices only. */
export function catalogForPrompt(catalog: CatalogEntry[]): Array<Pick<CatalogEntry, 'id' | 'kind' | 'name' | 'unitPrice'>> {
  return catalog.slice(0, MAX_CATALOG_ITEMS).map(({ id, kind, name, unitPrice }) => ({ id, kind, name, unitPrice }));
}

export interface PackageValues {
  name: string;
  description: string;
  eventType: string;
  attendees: number;
  discountPercent: number | null;
}

/** The package that is saved. It is always a draft: publishing is a later, separate decision of the company. */
export function newPackage(values: PackageValues, company: Pick<Company, 'id' | 'name' | 'logoUrl'>, lines: PackageLine[]): NewEventPackage {
  return {
    companyId: company.id,
    company: { name: company.name, logoUrl: company.logoUrl },
    name: values.name.trim(),
    description: values.description.trim(),
    eventType: values.eventType,
    guestRange: { min: Math.max(1, Math.floor(values.attendees * GUEST_RANGE_BELOW)), max: Math.ceil(values.attendees * GUEST_RANGE_ABOVE) },
    items: lines.map((line) => ({ itemType: line.kind, itemId: line.id, name: line.name, quantity: line.quantity, unitPrice: line.unitPrice })),
    totalPrice: totalAfterDiscount(lines, values.discountPercent),
    currency: PACKAGE_CURRENCY,
    isAiGenerated: true,
    status: 'draft',
  };
}
