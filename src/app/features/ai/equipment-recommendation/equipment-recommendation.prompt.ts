import type { AiPrompt } from '@core/ai';

export interface RecommendationInput {
  description: string;
  guests: number;
  eventId: string | null;
}

export interface RecommendationOutput {
  items: Array<{ query: string; why: string }>;
}

export function parseRecommendationOutput(raw: unknown): RecommendationOutput {
  const items = (raw as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) throw new Error('items must be a list');

  const cleanItems = items
    .slice(0, 8)
    .map((item) => {
      const row = item as { query?: unknown; why?: unknown } | null;
      const query = typeof row?.query === 'string' ? row.query.trim() : '';
      const why = typeof row?.why === 'string' ? row.why.trim() : '';
      if (!query || !why) throw new Error('Every recommendation needs a product search and reason');
      return { query: query.slice(0, 100), why: why.slice(0, 220) };
    });

  if (!cleanItems.length) throw new Error('At least one equipment recommendation is required');
  return { items: cleanItems };
}

export const equipmentRecommendationPrompt: AiPrompt<RecommendationInput, RecommendationOutput> = {
  feature: 'equipment-recommendation',
  system:
    'You recommend event equipment. Return only JSON: {"items":[{"query":"catalog product keywords","why":"short reason"}]}. ' +
    'Suggest at most 8 distinct equipment types. Do not invent product ids, prices, availability, or quantities. Use concise keywords that can match a real product listing.',
  buildPrompt: (input) =>
    `Recommend equipment for this event: ${input.description}. Guest count: ${input.guests}. ` +
    'Return searchable product keywords and a short reason for each. Do not return quantities or prices.',
  parse: parseRecommendationOutput,
  mockAnswer: () => ({
    items: [
      { query: 'chair', why: 'Seating for event guests.' },
      { query: 'LED screen', why: 'Display presentations or event visuals.' },
    ],
  }),
};
