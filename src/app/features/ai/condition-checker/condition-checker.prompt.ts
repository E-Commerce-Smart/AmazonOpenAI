// Module #11 AI Equipment Condition Checker — the prompt and the check of the answer. The AI looks at the photos and
// suggests a rating; the company decides (see condition-checker.logic.ts).
import type { AiPrompt } from '@core/ai';
import { CONDITIONS, FINDING_TYPES, SEVERITIES, type Condition, type Finding, type FindingType, type PhotoMoment, type Severity } from './condition-checker.logic';

export interface CheckInput {
  productName: string;
  /** The rating now written in the inventory. */
  currentCondition: Condition;
  photoCount: number;
  moment: PhotoMoment;
}

export interface CheckAnswer {
  rating: Condition;
  findings: Finding[];
  /** From 0 (not sure at all) to 1 (very sure). */
  confidence: number;
}

const MAX_FINDINGS = 10;
const MAX_NOTE_LENGTH = 200;

/** Words the model may use for the same ratings. */
const RATING_ALIASES: Record<string, Condition> = { poor: 'damaged', bad: 'damaged', excellent: 'new', 'like new': 'new', 'like-new': 'new', repair: 'needs-repair', 'needs repair': 'needs-repair' };

function ratingOf(value: unknown): Condition {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : '';
  const found = CONDITIONS.find((condition) => condition === text) ?? RATING_ALIASES[text];
  if (!found) throw new Error('rating is missing or unknown');
  return found;
}

function typeOf(value: unknown): FindingType {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return FINDING_TYPES.find((type) => type === text) ?? 'other';
}

/** An unknown severity is treated as "medium", so the company still looks at it. */
function severityOf(value: unknown): Severity {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return SEVERITIES.find((severity) => severity === text) ?? 'medium';
}

function parseFinding(raw: unknown): Finding | null {
  const finding = raw as Record<string, unknown> | null;
  const note = typeof finding?.['note'] === 'string' ? finding['note'].trim().slice(0, MAX_NOTE_LENGTH) : '';
  if (!finding || note === '') return null;
  return { type: typeOf(finding['type']), severity: severityOf(finding['severity']), note };
}

export function parseCheckAnswer(raw: unknown): CheckAnswer {
  const answer = raw as Record<string, unknown> | null;
  if (!answer) throw new Error('empty answer');

  const findings = Array.isArray(answer['findings']) ? answer['findings'].slice(0, MAX_FINDINGS).map(parseFinding).filter((finding): finding is Finding => finding !== null) : [];
  const confidence = answer['confidence'];
  return {
    rating: ratingOf(answer['rating']),
    findings,
    // Without a usable confidence we say "not sure", never "sure".
    confidence: typeof confidence === 'number' && Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0,
  };
}

export const conditionCheckerPrompt: AiPrompt<CheckInput, CheckAnswer> = {
  feature: 'condition-checker',
  system:
    'You check the condition of rental event equipment from photos. Look for scratches, dents, cracks, stains, rust, wear and missing parts. ' +
    `Answer ONLY with JSON: {"rating":"${CONDITIONS.join('|')}","findings":[{"type":"${FINDING_TYPES.join('|')}","severity":"${SEVERITIES.join('|')}","note":"one short sentence"}],"confidence":number from 0 to 1}. ` +
    'Only report what you can really see. If the photos are unclear, say so with a low confidence. You only suggest: the company decides.',
  buildPrompt: ({ productName, currentCondition, photoCount, moment }) =>
    `Item: ${productName}. Current rating in the inventory: ${currentCondition}. ${photoCount} photo(s) taken ${moment} the rental are attached. Check the condition.`,
  parse: parseCheckAnswer,
  mockAnswer: ({ currentCondition }) => ({
    rating: currentCondition === 'new' ? 'good' : currentCondition,
    findings: [
      { type: 'scratch', severity: 'low', note: 'A small scratch on the front surface.' },
      { type: 'wear', severity: 'low', note: 'Light wear on the edges.' },
    ],
    confidence: 0.7,
  }),
};
