import type { AiPrompt } from '@core/ai';

export type EnhancementMode = 'background' | 'lighting' | 'both';

export interface ImageEnhancerInput {
  mode: EnhancementMode;
}

export interface ImageEnhancerOutput {
  imageUrl: string;
  description: string;
}

export function parseImageEnhancerOutput(raw: unknown): ImageEnhancerOutput {
  const answer = raw as { imageUrl?: unknown; description?: unknown } | null;
  const imageUrl = typeof answer?.imageUrl === 'string' ? answer.imageUrl : '';
  const description = typeof answer?.description === 'string' ? answer.description.slice(0, 500) : '';
  if (imageUrl && !/^https:\/\//.test(imageUrl) && !/^data:image\//.test(imageUrl)) {
    throw new Error('The generated image must be a secure image URL.');
  }
  return { imageUrl, description };
}

export const imageEnhancerPrompt: AiPrompt<ImageEnhancerInput, ImageEnhancerOutput> = {
  feature: 'image-enhancer',
  system: 'Return a JSON object with imageUrl and description. Describe only visible product details. Do not invent product specifications.',
  buildPrompt: (input) => `Create a clean ecommerce product photo. Requested mode: ${input.mode}. Keep the product shape, material, color and details accurate.`,
  parse: parseImageEnhancerOutput,
  mockAnswer: () => ({ imageUrl: '', description: 'Demo preview: the original image with a subtle lighting adjustment.' }),
};
