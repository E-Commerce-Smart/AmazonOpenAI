// OWNER: Alaa (alaa) — AI prompt and parser for #16 AI Event Feasibility Analyzer.
import type { AiPrompt } from '@core/ai';
import { clampScore, cleanSuggestion, type EventFacts, type FeasibilitySuggestion } from './feasibility-analyzer.logic';

export interface FeasibilityInput {
  event: EventFacts;
  catalog: Array<{ id: string; name: string }>;
}

export interface FeasibilityOutput {
  score: number;
  challenges: string[];
  budgetGaps: string[];
  missing: string[];
  suggestions: FeasibilitySuggestion[];
}

const MAX_LINES = 8;
const MAX_CATALOG_IN_PROMPT = 25;

function texts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, MAX_LINES);
}

export const feasibilityPrompt: AiPrompt<FeasibilityInput, FeasibilityOutput> = {
  feature: 'feasibility-analyzer',
  system:
    'You check if an event is feasible BEFORE the customer books anything. Use only the given facts: the budget, the costs and the counts are already calculated, do not change them. Answer ONLY with JSON: {"score":0-100,"challenges":["string"],"budgetGaps":["string"],"missing":["string"],"suggestions":[{"label":"string","category":"furniture|sound-lighting|screens|stage|decor|photography|catering|venue|other","quantity":number,"priority":"low|medium|high","reason":"string","productId":"a real id from the catalog or null"}]}.',
  buildPrompt: ({ event, catalog }) => {
    const catalogText = catalog.slice(0, MAX_CATALOG_IN_PROMPT).map((item) => `${item.id}: ${item.name}`).join('\n') || '(empty)';
    return [
      `Event: ${event.name} (${event.type}) in ${event.city}, ${event.startDate} to ${event.endDate}, ${event.attendees} guests.`,
      `Budget: ${event.budgetTotal} ${event.currency}. Planned in the budget plan: ${event.plannedTotal}. Known requirement costs: ${event.requirementsTotal}. Over budget by: ${event.overBudgetBy}.`,
      `Requirements: ${event.openRequirements} open, ${event.linkedRequirements} linked. Labels: ${event.requirementLabels.join(', ') || 'none'}.`,
      `Catalog:\n${catalogText}`,
    ].join('\n');
  },
  parse(raw) {
    const answer = raw as Record<string, unknown> | null;
    if (!answer || typeof answer !== 'object' || answer['score'] === undefined || !Array.isArray(answer['challenges'])) {
      throw new Error('score or challenges is missing');
    }
    const suggestions = (Array.isArray(answer['suggestions']) ? answer['suggestions'] : [])
      .map(cleanSuggestion)
      .filter((item): item is FeasibilitySuggestion => item !== null)
      .slice(0, MAX_LINES);
    return {
      score: clampScore(answer['score']),
      challenges: texts(answer['challenges']),
      budgetGaps: texts(answer['budgetGaps']),
      missing: texts(answer['missing']),
      suggestions,
    };
  },
  mockAnswer: ({ event, catalog }) => ({
    score: event.overBudgetBy > 0 ? 55 : 80,
    challenges: [`${event.attendees} guests need enough seating and sound.`],
    budgetGaps: event.overBudgetBy > 0 ? [`The known costs are ${event.overBudgetBy} ${event.currency} above the budget.`] : [],
    missing: event.openRequirements === 0 ? ['No requirements are listed yet.'] : [],
    suggestions: [
      { label: catalog[0]?.name ?? 'Extra chairs', category: 'furniture', quantity: Math.max(1, event.attendees), priority: 'medium', reason: 'Every guest needs a seat.', productId: catalog[0]?.id ?? null },
    ],
  }),
};
