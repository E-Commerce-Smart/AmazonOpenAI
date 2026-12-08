// Module #5 AI Budget Planner — the maths (no Angular, easy to unit test).
// The AI only suggests percentages. Percentages that add up to 100, the amounts and the overspend warnings
// are calculated HERE, so a wrong answer from the model cannot break the budget.

/** The parts every budget is split into. The AI may only use these names. */
export const BUDGET_CATEGORIES = ['Venue', 'Equipment', 'Food', 'Decor', 'Photo', 'Other'] as const;
export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

/** A single part of the budget may take at most this share before we warn the user. */
export const BIG_SHARE_PERCENT = 60;
const TOTAL_PERCENT = 100;

export interface SplitSuggestion {
  category: BudgetCategory;
  percent: number;
  reason: string;
}

export interface BudgetLine extends SplitSuggestion {
  /** percent x budget, in the currency of the budget. */
  amount: number;
}

/** What an event already has in its budget (see the events entity). */
export interface ExistingAllocation {
  category: string;
  planned: number;
  actual: number;
}

const sameName = (first: string, second: string): boolean => first.trim().toLowerCase() === second.trim().toLowerCase();

/** Turns any positive numbers into whole percentages that add up to exactly 100 (largest remainder method). */
export function toWholePercents(rawValues: number[]): number[] {
  const safeValues = rawValues.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const sum = safeValues.reduce((total, value) => total + value, 0);
  if (sum === 0) return safeValues.map(() => 0);

  const exactShares = safeValues.map((value) => (value * TOTAL_PERCENT) / sum);
  const percents = exactShares.map((share) => Math.floor(share));
  const missing = TOTAL_PERCENT - percents.reduce((total, percent) => total + percent, 0);

  // The few missing points go to the parts that lost the most when we rounded down.
  const biggestLossFirst = exactShares
    .map((share, index) => ({ index, loss: share - Math.floor(share) }))
    .sort((first, second) => second.loss - first.loss);
  for (let step = 0; step < missing; step++) percents[biggestLossFirst[step].index] += 1;
  return percents;
}

/** Keeps only the parts with a share, in the fixed order of BUDGET_CATEGORIES, and makes them add up to 100. */
export function cleanSplit(suggestions: SplitSuggestion[]): SplitSuggestion[] {
  const ordered = BUDGET_CATEGORIES.map((category) => {
    const found = suggestions.find((suggestion) => suggestion.category === category);
    return { category, rawPercent: found?.percent ?? 0, reason: found?.reason ?? '' };
  });
  const wholePercents = toWholePercents(ordered.map((part) => part.rawPercent));
  return ordered
    .map((part, index) => ({ category: part.category, percent: wholePercents[index], reason: part.reason }))
    .filter((part) => part.percent > 0);
}

/** amount = percent x budget. The cents left over by rounding go to the biggest part, so the amounts add up to the budget. */
export function addAmounts(split: SplitSuggestion[], totalBudget: number): BudgetLine[] {
  const totalCents = Math.round(totalBudget * 100);
  const cents = split.map((part) => Math.floor((part.percent * totalCents) / TOTAL_PERCENT));
  const leftover = totalCents - cents.reduce((total, value) => total + value, 0);
  const biggestIndex = split.reduce((best, part, index) => (part.percent > split[best].percent ? index : best), 0);
  if (split.length > 0) cents[biggestIndex] += leftover;
  return split.map((part, index) => ({ ...part, amount: cents[index] / 100 }));
}

/** Warnings that come from our own numbers (the AI's own warnings are shown next to them). */
export function overspendWarnings(lines: BudgetLine[], existing: ExistingAllocation[], totalBudget: number, currency: string): string[] {
  const warnings: string[] = [];

  const alreadySpent = existing.reduce((total, allocation) => total + allocation.actual, 0);
  if (alreadySpent > totalBudget) {
    warnings.push(`You already spent ${alreadySpent} ${currency} on this event, which is more than the whole budget of ${totalBudget} ${currency}.`);
  }
  for (const line of lines) {
    const spentOnIt = existing.find((allocation) => sameName(allocation.category, line.category))?.actual ?? 0;
    if (spentOnIt > line.amount) {
      warnings.push(`You already spent ${spentOnIt} ${currency} on ${line.category}, which is more than the ${line.amount} ${currency} planned here.`);
    }
    if (line.percent > BIG_SHARE_PERCENT) {
      warnings.push(`${line.category} takes ${line.percent} % of the budget. Check that the other parts still have enough.`);
    }
  }
  return warnings;
}

/** The allocations to save on the event: the new plan, and the old parts we did not touch (so nothing already spent is lost). */
export function allocationsToSave(lines: BudgetLine[], existing: ExistingAllocation[]): ExistingAllocation[] {
  const planned = lines.map((line) => ({
    category: line.category,
    planned: line.amount,
    actual: existing.find((allocation) => sameName(allocation.category, line.category))?.actual ?? 0,
  }));
  const untouched = existing.filter((allocation) => !lines.some((line) => sameName(allocation.category, line.category)));
  return [...planned, ...untouched];
}
