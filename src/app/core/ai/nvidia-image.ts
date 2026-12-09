// OWNER: Wadea (wadea) — makes a picture with NVIDIA's image model (no Angular, easy to test).
// The hosted model can only CREATE images from text (it does not accept our own photos), so the product image
// enhancer works in two steps: the vision model describes the photo, then this model draws a clean studio picture of
// that kind of product. The result is a NEW illustration, never the user's real photo, and the answer says so.
import { AiError } from './ai-errors';

/** Image generation and editing, distilled (4 steps), answers in a few seconds. Sent to environment.aiImageApiUrl. */
export const NVIDIA_IMAGE_MODEL = 'black-forest-labs/flux.2-klein-4b';

/** The one feature that makes a picture instead of text. */
export const IMAGE_FEATURE = 'image-enhancer';

export const IMAGE_SIZE = 1024;
export const IMAGE_STEPS = 4;

/** Shown next to the generated picture, so nobody mistakes it for a real photo of the product. */
export const GENERATED_IMAGE_NOTICE = 'AI-generated illustration of this kind of product, not your real photo.';

export const DESCRIBE_PRODUCT_SYSTEM =
  'You describe a product photo for an image generator. Answer with ONE short sentence: what the product is, its colour, material and shape. ' +
  'No background, no people, no brand names, no quotes.';

const MAX_DESCRIPTION_LENGTH = 300;

export interface ImageBody {
  prompt: string;
  width: number;
  height: number;
  steps: number;
}

export interface ImageAnswer {
  artifacts?: Array<{ base64?: string; finishReason?: string }>;
}

/** The text the image model gets. `mode` is the choice of the page: 'background', 'lighting' or 'both'. */
export function buildImagePrompt(description: string, mode: unknown): string {
  const wantsBackground = mode !== 'lighting';
  const wantsLighting = mode !== 'background';
  const parts = [`Professional product photo of ${description.trim().slice(0, MAX_DESCRIPTION_LENGTH)}`];
  if (wantsBackground) parts.push('on a clean plain white background');
  if (wantsLighting) parts.push('soft even studio lighting');
  parts.push('sharp focus, centered, realistic, no text, no watermark');
  return parts.join(', ');
}

export function buildImageBody(prompt: string): ImageBody {
  return { prompt, width: IMAGE_SIZE, height: IMAGE_SIZE, steps: IMAGE_STEPS };
}

/** The picture of the answer as a data URL, or a 'bad-answer' error (for example when NVIDIA filtered the picture). */
export function readImageUrl(answer: ImageAnswer | null): string {
  const artifact = answer?.artifacts?.[0];
  if (!artifact?.base64 || (artifact.finishReason && artifact.finishReason !== 'SUCCESS')) throw new AiError('bad-answer');
  return `data:image/jpeg;base64,${artifact.base64}`;
}
