// OWNER: Wadea (wadea) — THE AI CONTRACT. Every AI feature in the app codes against this and nothing else.
// Wadea keeps it stable (additive changes only) and swaps the real provider behind it.
// Rule for all AI answers: suggestions must reference REAL catalog ids (products/services/venues/catering). Never invent items.

export type AiItemType = 'product' | 'service' | 'venue' | 'catering';

export interface AiSuggestedItem {
  type: AiItemType;
  id: string;
  reason: string;
  /** optional suggested quantity / mode so UI can offer "add to cart" / "add to requirements" */
  quantity?: number;
  mode?: 'buy' | 'rent';
}

export interface AiRequest {
  /** module slug, e.g. 'event-designer' — used for prompt lookup, logging and rate limiting */
  feature: string;
  prompt?: string;
  /** images/video frames the user uploaded (object URLs, data URLs or File objects) */
  images?: Array<File | string>;
  /** feature-specific structured input (attendees, budget, dates ...) */
  params?: Record<string, unknown>;
  /** conversation so far, for chat-like features */
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

export interface AiResponse<TData = Record<string, unknown>> {
  text?: string;
  /** feature-specific structured output (layout, budget split, schedule ...) */
  data: TData;
  suggestedItems: AiSuggestedItem[];
  model: string;
  /** id of the logged `aiRuns` row */
  runId?: string;
}

/** What a concrete provider (mock, Gemini via Firebase AI Logic, ...) must implement. */
export interface AiProvider {
  readonly name: string;
  run<TData = Record<string, unknown>>(req: AiRequest): Promise<AiResponse<TData>>;
}
