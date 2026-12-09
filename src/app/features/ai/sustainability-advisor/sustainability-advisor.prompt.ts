// OWNER: Alaa (alaa) — AI prompt and parser for module #21 AI Sustainability Advisor.
import type { AiPrompt } from '@core/ai';

export interface SustainabilityAlternative {
  currentId: string;
  betterId: string;
  reason: string;
}

export interface SustainabilityInput {
  eventName: string;
  currentItems: Array<{ id: string; name: string }>;
  catalogOptions: Array<{ id: string; name: string; tags: string[] }>;
}

export interface SustainabilityOutput {
  alternatives: SustainabilityAlternative[];
  tips: string[];
}

/** Keep only alternatives whose betterId exists in the published catalog. */
export function filterCatalogAlternatives(
  alternatives: readonly SustainabilityAlternative[],
  catalogIds: ReadonlySet<string>,
): SustainabilityAlternative[] {
  return alternatives.filter((alt) => catalogIds.has(alt.betterId) && alt.betterId !== alt.currentId);
}

export const sustainabilityAdvisorPrompt: AiPrompt<SustainabilityInput, SustainabilityOutput> = {
  feature: 'sustainability-advisor',
  system:
    'You recommend greener, reusable, or energy-efficient catalog alternatives for an event. Answer ONLY with JSON: {"alternatives":[{"currentId":"string","betterId":"string","reason":"string"}],"tips":["string"]}. Only use real ids from catalogOptions.',
  buildPrompt: (input) => {
    const cur = input.currentItems.map((i) => `${i.id}:${i.name}`).join(', ') || 'None';
    const cat = input.catalogOptions.slice(0, 20).map((c) => `${c.id}:${c.name} [${c.tags.join(',')}]`).join('\n');
    return `Event: ${input.eventName}\nCurrent linked items: ${cur}\nCatalog options:\n${cat}`;
  },
  parse(raw) {
    const obj = raw as Partial<SustainabilityOutput>;
    if (!obj || !Array.isArray(obj.alternatives)) {
      throw new Error('alternatives array is missing');
    }
    const alternatives = obj.alternatives
      .filter((a) => a && typeof a.currentId === 'string' && typeof a.betterId === 'string')
      .map((a) => ({
        currentId: a.currentId.trim(),
        betterId: a.betterId.trim(),
        reason: String(a.reason ?? '').trim() || 'More reusable and energy-efficient option.',
      }));
    const tips = Array.isArray(obj.tips) ? obj.tips.map(String) : [];
    return { alternatives, tips };
  },
  mockAnswer: (input) => {
    const firstCurrent = input.currentItems[0];
    const greener = input.catalogOptions.find((c) => c.id !== firstCurrent?.id) ?? input.catalogOptions[0];
    return {
      alternatives:
        firstCurrent && greener && firstCurrent.id !== greener.id
          ? [
              {
                currentId: firstCurrent.id,
                betterId: greener.id,
                reason: `${greener.name} reduces single-use waste and lowers power draw.`,
              },
            ]
          : [],
      tips: [
        'Choose rental equipment over single-use items where possible.',
        'Consolidate supplier deliveries to cut transport emissions.',
      ],
    };
  },
};
