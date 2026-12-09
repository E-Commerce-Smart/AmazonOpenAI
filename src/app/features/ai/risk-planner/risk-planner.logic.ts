// AI #20 Risk & Contingency Planner — the risk level and the saved notes are made in code. The AI only lists risks and plans.
export type Level = 'low' | 'medium' | 'high';

export interface Risk {
  title: string;
  probability: Level;
  impact: Level;
  plan: string;
}

const LEVEL_POINTS: Record<Level, number> = { low: 1, medium: 2, high: 3 };
const MAX_RISKS = 10;

export function levelOf(value: unknown): Level {
  const text = String(value ?? '').trim().toLowerCase();
  return text === 'low' || text === 'high' ? text : 'medium';
}

/** Risk level = probability × impact (1 to 9). */
export function riskScore(risk: Risk): number {
  return LEVEL_POINTS[risk.probability] * LEVEL_POINTS[risk.impact];
}

export function riskLabel(risk: Risk): string {
  const score = riskScore(risk);
  if (score >= 6) return 'High';
  if (score >= 3) return 'Medium';
  return 'Low';
}

/** Reads one risk of the model. A risk without a title is dropped (returns null). */
export function cleanRisk(raw: unknown): Risk | null {
  const item = raw as Record<string, unknown> | null;
  if (!item || typeof item['title'] !== 'string' || item['title'].trim().length === 0) return null;
  return {
    title: item['title'].trim(),
    probability: levelOf(item['probability']),
    impact: levelOf(item['impact']),
    plan: typeof item['plan'] === 'string' && item['plan'].trim().length > 0 ? item['plan'].trim() : 'No plan given.',
  };
}

/** Highest risk first; the sort keeps the order of the model for equal risks. */
export function sortRisks(risks: Risk[]): Risk[] {
  return [...risks].sort((first, second) => riskScore(second) - riskScore(first)).slice(0, MAX_RISKS);
}

/** The text that "Save as notes" adds at the END of the event description. Nothing that is already there is removed. */
export function appendRiskNotes(description: string, risks: Risk[], dateText: string): string {
  const lines = risks.map((risk) => `- ${risk.title} (probability ${risk.probability}, impact ${risk.impact}): ${risk.plan}`);
  const block = [`Risk plan (${dateText}):`, ...lines].join('\n');
  return description.trim().length === 0 ? block : `${description}\n\n${block}`;
}
