// OWNER: Wadea (wadea) — the REAL AI. It sends the request to our own address (environment.aiApiUrl = /api/ai).
// A proxy adds the secret key and forwards the call to NVIDIA (dev: proxy.conf.mjs, real site: a server function),
// so no key is ever in this code. NVIDIA speaks the same chat format as OpenAI.
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '@env/environment';
import { prepareImage } from './ai-image';
import { AiError, type AiErrorCode } from './ai-errors';
import { extractJson } from './ai-json';
import type { AiItemType, AiProvider, AiRequest, AiResponse, AiSuggestedItem } from './ai.contract';
import {
  DESCRIBE_PRODUCT_SYSTEM,
  GENERATED_IMAGE_NOTICE,
  IMAGE_FEATURE,
  NVIDIA_IMAGE_MODEL,
  buildImageBody,
  buildImagePrompt,
  readImageUrl,
  type ImageAnswer,
} from './nvidia-image';

/** Text + images + JSON answers. Tested: valid JSON in about 5 seconds. */
/** 429 means "too fast", 502/503/504 mean NVIDIA itself is down for a while, anything else is a plain failure. */
function errorCodeOf(error: unknown): AiErrorCode {
  if (!(error instanceof HttpErrorResponse)) return 'failed';
  if (error.status === 429) return 'rate-limited';
  if (error.status === 502 || error.status === 503 || error.status === 504) return 'unavailable';
  return 'failed';
}

export const NVIDIA_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';

const ITEM_TYPES: AiItemType[] = ['product', 'service', 'venue', 'catering'];
// The model can "think" before it answers, and the thinking counts as tokens: with 2000 it often used all of them and the
// real answer came back EMPTY (every feature then failed with "answer we could not read"). We switch thinking off
// (3 s instead of 20 s, valid JSON) and keep a roomy limit for long answers.
const MAX_ANSWER_TOKENS = 4000;
const CREATIVITY = 0.2; // low = steady answers

type ImagePart = { type: 'image_url'; image_url: { url: string } };
type TextPart = { type: 'text'; text: string };
type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | Array<TextPart | ImagePart> };

interface ChatAnswer {
  choices?: Array<{ message?: { content?: string | null } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/** A picture the model can read: File -> small JPEG, blob: link -> small JPEG, data: and https: links stay as they are. */
async function toImageUrl(image: File | string): Promise<string> {
  if (typeof image !== 'string') return prepareImage(image);
  if (image.startsWith('blob:')) return prepareImage(await (await fetch(image)).blob());
  return image;
}

/** If the model answered with a list called suggestedItems, keep the well-formed entries (the gateway then drops unknown ids). */
function readSuggestedItems(data: unknown): AiSuggestedItem[] {
  const list = (data as { suggestedItems?: unknown } | null)?.suggestedItems;
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => ITEM_TYPES.includes(item?.type) && typeof item?.id === 'string')
    .map((item) => ({ type: item.type, id: item.id, reason: String(item.reason ?? ''), quantity: item.quantity, mode: item.mode }));
}

@Injectable({ providedIn: 'root' })
export class NvidiaAiProvider implements AiProvider {
  readonly name = NVIDIA_MODEL;
  private readonly http = inject(HttpClient);

  async run<TData = Record<string, unknown>>(request: AiRequest): Promise<AiResponse<TData>> {
    if (request.feature === IMAGE_FEATURE) return this.runImageFeature<TData>(request);

    const messages = await this.buildMessages(request);
    const answer = await this.send(messages);

    const text = answer.choices?.[0]?.message?.content ?? '';
    if (!text.trim()) throw new AiError('bad-answer');

    const data = extractJson(text) ?? {};
    return {
      text,
      data: data as TData,
      suggestedItems: readSuggestedItems(data),
      model: NVIDIA_MODEL,
      usage: { inputTokens: answer.usage?.prompt_tokens ?? 0, outputTokens: answer.usage?.completion_tokens ?? 0 },
    };
  }

  /** The product image enhancer: the vision model describes the photo, then the image model draws a clean picture of it. */
  private async runImageFeature<TData>(request: AiRequest): Promise<AiResponse<TData>> {
    const photo = request.images?.[0];
    if (!photo) throw new AiError('bad-answer');

    const description = await this.describeProduct(photo);
    const prompt = buildImagePrompt(description, request.params?.['mode']);
    const imageUrl = readImageUrl(await this.sendImage(buildImageBody(prompt)));
    const data = { imageUrl, description, isGenerated: true, notice: GENERATED_IMAGE_NOTICE };
    return { text: description, data: data as TData, suggestedItems: [], model: NVIDIA_IMAGE_MODEL };
  }

  private async describeProduct(photo: File | string): Promise<string> {
    const messages: ChatMessage[] = [
      { role: 'system', content: DESCRIBE_PRODUCT_SYSTEM },
      { role: 'user', content: [{ type: 'text', text: 'Describe this product.' }, { type: 'image_url', image_url: { url: await toImageUrl(photo) } }] },
    ];
    const text = (await this.send(messages)).choices?.[0]?.message?.content ?? '';
    if (!text.trim()) throw new AiError('bad-answer');
    return text.trim();
  }

  private async sendImage(body: ReturnType<typeof buildImageBody>): Promise<ImageAnswer> {
    try {
      return await firstValueFrom(this.http.post<ImageAnswer>(environment.aiImageApiUrl, body));
    } catch (error) {
      throw new AiError(errorCodeOf(error));
    }
  }

  private async buildMessages(request: AiRequest): Promise<ChatMessage[]> {
    const messages: ChatMessage[] = [];
    if (request.system) messages.push({ role: 'system', content: request.system });
    for (const turn of request.history ?? []) messages.push({ role: turn.role, content: turn.text });

    const prompt = request.prompt ?? '';
    if (!request.images?.length) {
      messages.push({ role: 'user', content: prompt });
      return messages;
    }
    const pictures: ImagePart[] = [];
    for (const image of request.images) pictures.push({ type: 'image_url', image_url: { url: await toImageUrl(image) } });
    messages.push({ role: 'user', content: [{ type: 'text', text: prompt }, ...pictures] });
    return messages;
  }

  private async send(messages: ChatMessage[]): Promise<ChatAnswer> {
    try {
      return await firstValueFrom(
        this.http.post<ChatAnswer>(environment.aiApiUrl, {
          model: NVIDIA_MODEL,
          messages,
          max_tokens: MAX_ANSWER_TOKENS,
          temperature: CREATIVITY,
          chat_template_kwargs: { enable_thinking: false },
        }),
      );
    } catch (error) {
      throw new AiError(errorCodeOf(error));
    }
  }
}
