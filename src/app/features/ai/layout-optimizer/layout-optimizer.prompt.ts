// Module #17 AI Venue Layout Optimizer — the prompt and the check of the answer. The geometry is already computed by
// layout-optimizer.logic.ts; the AI only explains it and gives a few tips. It cannot change a number or a position.
import type { AiPrompt } from '@core/ai';
import { labelOfLayout, type LayoutSummary } from './layout-optimizer.logic';

export interface LayoutAnswer {
  explanation: string;
  tips: string[];
}

const MAX_EXPLANATION_LENGTH = 800;
const MAX_TIPS = 5;
const MAX_TIP_LENGTH = 200;

export function parseLayoutAnswer(raw: unknown): LayoutAnswer {
  const answer = raw as Record<string, unknown> | null;
  const explanation = typeof answer?.['explanation'] === 'string' ? answer['explanation'].trim().slice(0, MAX_EXPLANATION_LENGTH) : '';
  if (!answer || explanation === '') throw new Error('the explanation is missing');

  const rawTips = Array.isArray(answer['tips']) ? answer['tips'] : [];
  const tips = rawTips
    .filter((tip): tip is string => typeof tip === 'string')
    .map((tip) => tip.trim().slice(0, MAX_TIP_LENGTH))
    .filter((tip) => tip !== '')
    .slice(0, MAX_TIPS);
  return { explanation, tips };
}

export const layoutOptimizerPrompt: AiPrompt<LayoutSummary, LayoutAnswer> = {
  feature: 'layout-optimizer',
  system:
    'You explain a venue layout that was already calculated by the program. Answer ONLY with JSON: {"explanation":"2 to 4 sentences","tips":["short practical tip"]}. ' +
    'Use ONLY the numbers you are given. Never change, add or invent a number, a position or a rule. ' +
    'Explain why this arrangement suits the layout type, mention any warning or failed check in plain words, and give up to 5 practical tips about comfort, accessibility and safety.',
  buildPrompt: (summary) => `Layout summary (calculated by the program): ${JSON.stringify(summary)}`,
  parse: parseLayoutAnswer,
  mockAnswer: (summary) => {
    const problems = summary.checks.filter((check) => check.status !== 'ok');
    const problemText = problems.length > 0 ? ` Look at: ${problems.map((check) => check.label.toLowerCase()).join(', ')}.` : ' All checks passed.';
    return {
      explanation: `A ${labelOfLayout(summary.layoutType).toLowerCase()} layout for ${summary.guests} guests in a ${summary.roomWidth} m by ${summary.roomLength} m room uses ${summary.rowsUsed} row(s) with ${summary.unitsPerRow} per row and ${summary.aisleWidth} m aisles.${problemText}`,
      tips: ['Keep the aisles and the exits free of bags and decoration.', 'Tell the guests with a wheelchair where their spaces are.'],
    };
  },
};
