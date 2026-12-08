// GENERATED from team/entities/aiRuns.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.

/** AI run log — Every call through the AI Service is logged here (history, rate limiting, debugging, cost tracking). */
export interface AiRun {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId?: string;
  feature: string; // module slug, e.g. event-designer
  model: string;
  input: {
    prompt?: string;
    imageUrls?: string[];
    params: Record<string, unknown>;
  };
  output: {
    text?: string;
    data: Record<string, unknown>;
    suggestedItems: Array<{
      type: 'product' | 'service' | 'venue' | 'catering';
      id: string;
      reason: string;
    }>;
  };
  tokens: {
    input: number;
    output: number;
  };
  latencyMs: number;
  status: 'success' | 'error' | 'blocked';
  error?: string;
}

/** Payload for creating a AiRun (id and timestamps are added for you). */
export type NewAiRun = Omit<AiRun, 'id' | 'createdAt' | 'updatedAt'>;
