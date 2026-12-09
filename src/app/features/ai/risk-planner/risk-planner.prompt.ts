// OWNER: Alaa (alaa) — AI prompt and parser for #20 AI Risk & Contingency Planner.
import type { AiPrompt } from '@core/ai';
import { cleanRisk, sortRisks, type Risk } from './risk-planner.logic';

export interface RiskInput {
  name: string;
  type: string;
  startDate: string;
  city: string;
  attendees: number;
}

export interface RiskOutput {
  risks: Risk[];
}

export const riskPrompt: AiPrompt<RiskInput, RiskOutput> = {
  feature: 'risk-planner',
  system:
    'You list the operational risks of an event (cancellation, delays, weather, supplier no-show, low attendance, power or sound failure...) and a short contingency plan for each. Answer ONLY with JSON: {"risks":[{"title":"string","probability":"low|medium|high","impact":"low|medium|high","plan":"string"}]}.',
  buildPrompt: (input) => `Event: ${input.name} (${input.type}) in ${input.city} on ${input.startDate} with ${input.attendees} guests.`,
  parse(raw) {
    const answer = raw as { risks?: unknown } | null;
    if (!answer || !Array.isArray(answer.risks)) throw new Error('risks is missing');
    const risks = answer.risks.map(cleanRisk).filter((risk): risk is Risk => risk !== null);
    if (risks.length === 0) throw new Error('no usable risk');
    return { risks: sortRisks(risks) };
  },
  mockAnswer: (input) => ({
    risks: [
      { title: 'Bad weather', probability: 'medium', impact: 'high', plan: `Keep an indoor option in ${input.city}.` },
      { title: 'Supplier is late', probability: 'medium', impact: 'medium', plan: 'Confirm delivery one day before and keep a backup supplier.' },
      { title: 'Fewer guests than planned', probability: 'low', impact: 'low', plan: 'Agree flexible quantities with the caterer.' },
    ],
  }),
};
