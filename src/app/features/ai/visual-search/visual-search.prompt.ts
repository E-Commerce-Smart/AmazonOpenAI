import type { AiPrompt } from '@core/ai';

export interface VisualSearchInput {
  instruction: string;
}

export interface VisualSearchOutput {
  label: string;
  attributes: string[];
  queries: string[];
}

export function parseVisualSearchOutput(raw: unknown): VisualSearchOutput {
  const answer = raw as { label?: unknown; attributes?: unknown; queries?: unknown } | null;
  const label = typeof answer?.label === 'string' ? answer.label.trim().slice(0, 100) : '';
  const attributes = cleanList(answer?.attributes, 8);
  const queries = cleanList(answer?.queries, 8);
  if (!label || !queries.length) throw new Error('A label and catalog search terms are required');
  return { label, attributes, queries };
}

function cleanList(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, limit);
}

export const visualSearchPrompt: AiPrompt<VisualSearchInput, VisualSearchOutput> = {
  feature: 'visual-search',
  system:
    'Inspect the uploaded event equipment photo. Return only JSON: {"label":"short product type","attributes":["visible attribute"],"queries":["short catalog search term"]}. ' +
    'Describe visible details only. Do not guess brands, prices, availability, or product ids.',
  buildPrompt: (input) => input.instruction,
  parse: parseVisualSearchOutput,
  mockAnswer: () => ({
    label: 'Event equipment',
    attributes: ['Visual match preview'],
    queries: ['chair', 'LED screen'],
  }),
};
