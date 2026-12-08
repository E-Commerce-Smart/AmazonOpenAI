// OWNER: Wadea (wadea). Import from here:  import { AiGateway, type AiPrompt } from '@core/ai';
export { AiGateway, AI_PROVIDER, type AiJsonResult } from './ai-gateway.service';
export type { AiItemType, AiPrompt, AiProvider, AiRequest, AiResponse, AiSuggestedItem } from './ai.contract';
export { AiError, AI_LIMITS, AI_MESSAGES, type AiErrorCode } from './ai-errors';
export { CatalogSearch, type CatalogHit } from './catalog-search.service';
export { prepareImage } from './ai-image';
export { MockAiProvider } from './mock-ai.provider';
export { NvidiaAiProvider, NVIDIA_MODEL } from './nvidia-ai.provider';
export { AiResultCardComponent, AiChatBoxComponent, type ChatMessage } from './ui';
