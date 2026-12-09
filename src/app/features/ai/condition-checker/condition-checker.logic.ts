// Module #11 AI Equipment Condition Checker — the rules (no Angular, easy to unit test).
// The AI only looks at the photos and SUGGESTS a rating. The company decides, and only then the item and its history change.
import type { InventoryItem } from '@data/models/inventory-item.model';
import type { Product } from '@data/models/product.model';

export type Condition = InventoryItem['condition'];
export type HistoryEntry = InventoryItem['history'][number];

/** The ratings of the real inventory data (the entity decides them, not the AI). */
export const CONDITIONS: Condition[] = ['new', 'good', 'fair', 'damaged', 'needs-repair'];
export const FINDING_TYPES = ['scratch', 'dent', 'crack', 'stain', 'rust', 'wear', 'missing-part', 'other'] as const;
export type FindingType = (typeof FINDING_TYPES)[number];
export const SEVERITIES = ['low', 'medium', 'high'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const MAX_PHOTOS = 4;
/** Under this confidence the page tells the company to look closely. */
export const LOW_CONFIDENCE = 0.5;
const MAX_NOTES_LENGTH = 500;
const MAX_FINDINGS_IN_HISTORY = 5;

export type PhotoMoment = 'before' | 'after';

export interface Finding {
  type: FindingType;
  severity: Severity;
  note: string;
}

const CONDITION_LABELS: Record<Condition, string> = {
  new: 'New',
  good: 'Good',
  fair: 'Fair',
  damaged: 'Damaged',
  'needs-repair': 'Needs repair',
};

export function labelOfCondition(condition: Condition): string {
  return CONDITION_LABELS[condition];
}

/** The text shown for an item in the list: the name of its product and its code. */
export function itemLabel(item: InventoryItem, products: Product[]): string {
  const productName = products.find((product) => product.id === item.productId)?.name ?? 'Unknown product';
  return `${productName} — ${item.code}`;
}

/** Only the items of one product (when a page links here with ?product=<id>). */
export function itemsOfProduct(items: InventoryItem[], productId: string | null): InventoryItem[] {
  return productId ? items.filter((item) => item.productId === productId) : items;
}

const SEVERITY_ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** The worst findings first. */
export function sortedFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((first, second) => SEVERITY_ORDER[first.severity] - SEVERITY_ORDER[second.severity]);
}

export function confidencePercent(confidence: number): number {
  return Math.round(Math.min(1, Math.max(0, confidence)) * 100);
}

export function isLowConfidence(confidence: number): boolean {
  return confidence < LOW_CONFIDENCE;
}

export interface InspectionRecord {
  /** The rating the company confirmed or chose. */
  rating: Condition;
  suggestedRating: Condition;
  confidence: number;
  findings: Finding[];
  moment: PhotoMoment;
  /** What the company wrote itself (may be empty). */
  companyNote: string;
  byUserId: string;
  now: Date;
}

/** The history line of the inspection. It says what the AI suggested and what the company decided. */
export function inspectionEntry(record: InspectionRecord): HistoryEntry {
  const decision =
    record.rating === record.suggestedRating
      ? `Rating ${labelOfCondition(record.rating)} (confirmed AI suggestion, ${confidencePercent(record.confidence)}% sure).`
      : `Rating ${labelOfCondition(record.rating)} (changed by the company; AI suggested ${labelOfCondition(record.suggestedRating)}, ${confidencePercent(record.confidence)}% sure).`;
  const findings = sortedFindings(record.findings)
    .slice(0, MAX_FINDINGS_IN_HISTORY)
    .map((finding) => `${finding.severity} ${finding.type}`)
    .join(', ');
  const parts = [
    `Photos taken ${record.moment} the rental.`,
    decision,
    findings ? `Findings: ${findings}.` : 'No findings.',
    record.companyNote.trim() ? `Note: ${record.companyNote.trim()}` : '',
  ];
  return {
    at: record.now.toISOString(),
    action: 'inspection',
    byUserId: record.byUserId,
    notes: parts.filter((part) => part !== '').join(' ').slice(0, MAX_NOTES_LENGTH),
  };
}

/** What changes on the item: the condition and ONE new history line. Nothing else (status, location, rental) is touched. */
export function inspectionChanges(item: InventoryItem, rating: Condition, entry: HistoryEntry): Pick<InventoryItem, 'condition' | 'history'> {
  return { condition: rating, history: [...(item.history ?? []), entry] };
}
