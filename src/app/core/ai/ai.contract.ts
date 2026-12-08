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
  /** the instructions for the model (who it is, what to answer, the JSON shape). Set by runJson from AiPrompt.system. */
  system?: string;
  prompt?: string;
  /** images/video frames the user uploaded (object URLs, data URLs or File objects) */
  images?: Array<File | string>;
  /** feature-specific structured input (attendees, budget, dates ...) */
  params?: Record<string, unknown>;
  /** conversation so far, for chat-like features */
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  /** ONLY the mock provider reads this: the demo answer the feature wants to show. Real providers ignore it. */
  mockData?: unknown;
}

export interface AiResponse<TData = Record<string, unknown>> {
  text?: string;
  /** feature-specific structured output (layout, budget split, schedule ...) */
  data: TData;
  suggestedItems: AiSuggestedItem[];
  model: string;
  /** how many tokens the call used (for the aiRuns log), if the provider knows it */
  usage?: { inputTokens: number; outputTokens: number };
  /** id of the logged `aiRuns` row */
  runId?: string;
}

/** What a concrete provider (mock, Gemini via Firebase AI Logic, ...) must implement. */
export interface AiProvider {
  readonly name: string;
  run<TData = Record<string, unknown>>(req: AiRequest): Promise<AiResponse<TData>>;
}

/**
 * A prompt that belongs to ONE feature and lives in that feature's own folder (<slug>.prompt.ts).
 * Nobody edits a shared prompt file, so AI work never conflicts.
 */
export interface AiPrompt<TInput, TOutput> {
  /** the module slug, e.g. 'event-designer' */
  feature: string;
  /** instructions for the model: who it is, what to answer, and the exact JSON shape to return */
  system: string;
  /** turns the form values into the text sent to the model */
  buildPrompt(input: TInput): string;
  /** checks the model's JSON: return the clean data, or throw an Error if it does not have the right shape */
  parse(raw: unknown): TOutput;
  /** the demo answer shown while the mock provider is used (so the page works before a real model is connected) */
  mockAnswer?(input: TInput): TOutput;
}
