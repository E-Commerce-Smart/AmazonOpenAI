// AI #16 Event Feasibility Analyzer — the numbers are calculated here. The AI only judges and suggests.
import type { EventPlan } from '@data/models/event-plan.model';
import type { EventRequirement, NewEventRequirement } from '@data/models/event-requirement.model';
import type { Product } from '@data/models/product.model';

export type RequirementCategory = EventRequirement['category'];
export type RequirementPriority = EventRequirement['priority'];

export const REQUIREMENT_CATEGORIES: RequirementCategory[] = [
  'furniture',
  'sound-lighting',
  'screens',
  'stage',
  'decor',
  'photography',
  'catering',
  'venue',
  'other',
];

export interface FeasibilitySuggestion {
  label: string;
  category: RequirementCategory;
  quantity: number;
  priority: RequirementPriority;
  reason: string;
  /** A real catalog product id when the suggestion names equipment; null otherwise. */
  productId: string | null;
}

export interface EventFacts {
  name: string;
  type: string;
  startDate: string;
  endDate: string;
  city: string;
  attendees: number;
  budgetTotal: number;
  currency: string;
  plannedTotal: number;
  requirementsTotal: number;
  /** Positive when the known costs are above the budget. */
  overBudgetBy: number;
  openRequirements: number;
  linkedRequirements: number;
  requirementLabels: string[];
}

export function clampScore(value: unknown): number {
  const score = Number(value);
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, Math.round(score)));
}

export function scoreLabel(score: number): string {
  if (score >= 75) return 'Looks feasible';
  if (score >= 50) return 'Possible, with some work';
  return 'Risky: needs changes';
}

/** Money and counts come from the event and its requirements, never from the model. */
export function buildEventFacts(event: EventPlan, requirements: EventRequirement[]): EventFacts {
  const allocations = event.budget.allocations ?? [];
  const plannedTotal = allocations.reduce((sum, allocation) => sum + allocation.planned, 0);
  const requirementsTotal = requirements.reduce((sum, requirement) => sum + (requirement.estimatedCost ?? 0), 0);
  return {
    name: event.name,
    type: event.type,
    startDate: event.startDate,
    endDate: event.endDate,
    city: event.location.city,
    attendees: event.attendees,
    budgetTotal: event.budget.total,
    currency: event.budget.currency,
    plannedTotal,
    requirementsTotal,
    overBudgetBy: Math.max(0, Math.max(plannedTotal, requirementsTotal) - event.budget.total),
    openRequirements: requirements.filter((requirement) => requirement.status === 'open').length,
    linkedRequirements: requirements.filter((requirement) => requirement.status !== 'open').length,
    requirementLabels: requirements.map((requirement) => requirement.label),
  };
}

function cleanCategory(value: unknown): RequirementCategory {
  return REQUIREMENT_CATEGORIES.find((category) => category === value) ?? 'other';
}

function cleanPriority(value: unknown): RequirementPriority {
  return value === 'low' || value === 'high' ? value : 'medium';
}

/** Reads one suggestion of the model. A suggestion without a label is dropped (returns null). */
export function cleanSuggestion(raw: unknown): FeasibilitySuggestion | null {
  const item = raw as Partial<Record<keyof FeasibilitySuggestion, unknown>> | null;
  if (!item || typeof item.label !== 'string' || item.label.trim().length === 0) return null;
  const quantity = Math.floor(Number(item.quantity));
  return {
    label: item.label.trim().slice(0, 80),
    category: cleanCategory(item.category),
    quantity: Number.isFinite(quantity) && quantity >= 1 ? Math.min(quantity, 10000) : 1,
    priority: cleanPriority(item.priority),
    reason: typeof item.reason === 'string' ? item.reason.trim() : '',
    productId: typeof item.productId === 'string' && item.productId.trim().length > 0 ? item.productId.trim() : null,
  };
}

/** A suggestion that names equipment must name a REAL product; otherwise the link is removed (the text stays). */
export function keepRealProducts(suggestions: FeasibilitySuggestion[], productIds: ReadonlySet<string>): FeasibilitySuggestion[] {
  return suggestions.map((suggestion) => (suggestion.productId && !productIds.has(suggestion.productId) ? { ...suggestion, productId: null } : suggestion));
}

/** The requirement that "Add to requirements" creates. A real product adds a link and the price (calculated here). */
export function buildRequirement(eventId: string, suggestion: FeasibilitySuggestion, product: Product | null): NewEventRequirement {
  const requirement: NewEventRequirement = {
    eventId,
    label: suggestion.label,
    category: suggestion.category,
    quantity: suggestion.quantity,
    priority: suggestion.priority,
    status: 'open',
  };
  if (!product) return requirement;

  const unitPrice = product.offerType === 'rent' ? product.rentPriceDaily : product.salePrice;
  return {
    ...requirement,
    status: 'linked',
    ...(unitPrice !== undefined ? { estimatedCost: unitPrice * suggestion.quantity } : {}),
    linkedItem: { type: 'product', id: product.id, mode: product.offerType === 'rent' ? 'rent' : 'buy' },
  };
}
