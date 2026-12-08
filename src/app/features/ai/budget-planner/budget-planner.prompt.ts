// Module #5 AI Budget Planner — the prompt and the check of the answer. The AI suggests percentages only;
// the maths (100 %, amounts, overspend) is done in budget-planner.logic.ts.
import type { AiPrompt } from '@core/ai';
import { BUDGET_CATEGORIES, type BudgetCategory, type SplitSuggestion } from './budget-planner.logic';

export interface BudgetInput {
  totalBudget: number;
  currency: string;
  eventType: string;
  attendees: number;
  /** The parts the person cares about most. */
  priorities: BudgetCategory[];
}

export interface BudgetAnswer {
  split: SplitSuggestion[];
  warnings: string[];
  savings: string[];
}

const MAX_TEXT_LENGTH = 300;
const MAX_TIPS = 5;

function categoryOf(value: unknown): BudgetCategory | null {
  if (typeof value !== 'string') return null;
  return BUDGET_CATEGORIES.find((category) => category.toLowerCase() === value.trim().toLowerCase()) ?? null;
}

function textList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    .map((item) => item.trim().slice(0, MAX_TEXT_LENGTH))
    .slice(0, MAX_TIPS);
}

export function parseBudgetAnswer(raw: unknown): BudgetAnswer {
  const answer = raw as Record<string, unknown> | null;
  if (!answer || !Array.isArray(answer['split'])) throw new Error('split is missing');

  const split: SplitSuggestion[] = [];
  for (const item of answer['split'] as Array<Record<string, unknown>>) {
    const category = categoryOf(item?.['category']);
    const percent = item?.['percent'];
    const isNew = category !== null && !split.some((part) => part.category === category);
    if (!isNew || typeof percent !== 'number' || !Number.isFinite(percent) || percent <= 0) continue;
    const reason = typeof item['reason'] === 'string' ? item['reason'].trim().slice(0, MAX_TEXT_LENGTH) : '';
    split.push({ category, percent, reason });
  }
  if (split.length === 0) throw new Error('no usable part in the split');

  return { split, warnings: textList(answer['warnings']), savings: textList(answer['savings']) };
}

/** Rough shares used while the mock provider answers (before they are made to add up to 100). */
const MOCK_BASE_PERCENTS: Record<BudgetCategory, number> = { Venue: 35, Equipment: 15, Food: 25, Decor: 10, Photo: 10, Other: 5 };
const MOCK_PRIORITY_BONUS = 8;
const MOCK_LOW_COST_PER_GUEST = 10;

export const budgetPlannerPrompt: AiPrompt<BudgetInput, BudgetAnswer> = {
  feature: 'budget-planner',
  system:
    'You plan the budget of an event. Split it into these parts only: Venue, Equipment, Food, Decor, Photo, Other. ' +
    'Answer ONLY with JSON: {"split":[{"category":"Venue","percent":number,"reason":"one short sentence"}],' +
    '"warnings":["short text"],"savings":["short idea to spend less"]}. ' +
    'Give a percent for every part. Do not write money amounts: the app calculates them.',
  buildPrompt: ({ totalBudget, currency, eventType, attendees, priorities }) =>
    [
      `Event type: ${eventType}. Guests: ${attendees}. Total budget: ${totalBudget} ${currency}.`,
      priorities.length > 0 ? `The most important parts for the person: ${priorities.join(', ')}.` : 'The person has no favourite part.',
      'Split the budget in percent and add warnings and ideas to save money.',
    ].join('\n'),
  parse: parseBudgetAnswer,
  mockAnswer: ({ totalBudget, attendees, priorities }) => ({
    split: BUDGET_CATEGORIES.map((category) => ({
      category,
      percent: MOCK_BASE_PERCENTS[category] + (priorities.includes(category) ? MOCK_PRIORITY_BONUS : 0),
      reason: priorities.includes(category) ? `You said ${category} matters most, so it gets a bigger share.` : `A normal share for ${category}.`,
    })),
    warnings: totalBudget / Math.max(attendees, 1) < MOCK_LOW_COST_PER_GUEST ? ['The budget per guest is low. Expect to cut some parts.'] : [],
    savings: ['Ask two or three companies for a price before you book.', 'Rent equipment instead of buying it.'],
  }),
};
