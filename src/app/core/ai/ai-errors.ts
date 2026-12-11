// OWNER: Wadea (wadea) — the limits of every AI call and the friendly error messages shown to users.

export const AI_LIMITS = {
  /** one user can make this many AI calls per minute */
  callsPerMinute: 10,
  /** longest prompt we send to a model */
  maxPromptCharacters: 4000,
  /** how long we wait for an answer */
  timeoutMs: 30_000,
  /** the product image enhancer asks two models one after the other and NVIDIA queues picture requests (7 to 90 s seen) */
  imageTimeoutMs: 120_000,
};

export type AiErrorCode = 'rate-limited' | 'too-long' | 'timeout' | 'bad-answer' | 'unavailable' | 'failed';

/** Messages are written for the user, so a page can show error.message directly. */
export const AI_MESSAGES: Record<AiErrorCode, string> = {
  'rate-limited': 'You are asking too fast. Please wait a minute and try again.',
  'too-long': 'Your request is too long. Please shorten it and try again.',
  timeout: 'The AI took too long to answer. Please try again.',
  'bad-answer': 'The AI gave an answer we could not read. Please try again.',
  // The model company answered 502, 503 or 504, for example "content safety screening is temporarily unavailable" for photos.
  unavailable: 'The AI service is temporarily down. Please try again in a few minutes.',
  failed: 'The AI is not available right now. Please try again later.',
};

export class AiError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(AI_MESSAGES[code]);
  }
}
