// OWNER: Wadea (wadea) — makes a picture with NVIDIA's image model (no Angular, easy to test).
// The hosted model can only CREATE images from text (it does not accept our own photos), so the product image
// enhancer works in two steps: the vision model describes the photo, then this model draws a clean studio picture of
// that kind of product. The result is a NEW illustration, never the user's real photo, and the answer says so.
import { AiError } from './ai-errors';

/**
 * Image generation, sent to environment.aiImageApiUrl.
 * Tested against flux.2-klein-4b (it allows at most 4 steps): flux-3-image-klein draws the product much more accurately.
 * The address that is really called is the pathRewrite of /api/image in proxy.conf.mjs: change both together.
 */
export const NVIDIA_IMAGE_MODEL = 'black-forest-labs/flux-3-image-klein';

/** The one feature that makes a picture instead of text. */
export const IMAGE_FEATURE = 'image-enhancer';

export const IMAGE_SIZE = 1024;
// More steps = better shapes. Tested: 4 steps drew a chair without legs, 16 steps a correct one (about 8 s; 50 steps = 15 s).
// The app stops waiting after 30 s (AI_LIMITS.timeoutMs), so keep this low.
export const IMAGE_STEPS = 16;

/** Shown next to the generated picture, so nobody mistakes it for a real photo of the product. */
export const GENERATED_IMAGE_NOTICE = 'AI-generated illustration of this kind of product, not your real photo.';

export const DESCRIBE_PRODUCT_SYSTEM =
  'You describe a product photo for an image generator. Answer with ONE or TWO sentences, no more than 60 words: the exact kind of product, ' +
  'its colours, materials, shape, and the details that make it recognisable (for example number of legs, pattern, trim, handles). ' +
  'Describe ONE item only. No background, no people, no brand names, no quotes.';

const MAX_DESCRIPTION_LENGTH = 500;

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
  const parts = [
    `A high-end commercial e-commerce product photograph of ${description.trim().slice(0, MAX_DESCRIPTION_LENGTH)}`,
    'three-quarter front view, the whole product in frame',
  ];
  if (wantsBackground) parts.push('on a seamless pure white studio background with a soft natural shadow underneath');
  if (wantsLighting) parts.push('softbox studio lighting');
  parts.push('crisp detail, accurate materials and colours, ultra sharp, photorealistic, no text, no watermark');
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
