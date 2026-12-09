// OWNER: Wadea (wadea) — the REAL AI. It sends the request to our own address (environment.aiApiUrl = /api/ai).
// A proxy adds the secret key and forwards the call to NVIDIA (dev: proxy.conf.mjs, real site: a server function),
// so no key is ever in this code. NVIDIA speaks the same chat format as OpenAI.
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '@env/environment';
import { prepareImage } from './ai-image';
import { AiError } from './ai-errors';
import { extractJson } from './ai-json';
import type { AiItemType, AiProvider, AiRequest, AiResponse, AiSuggestedItem } from './ai.contract';

/** Text + images + JSON answers. Tested: valid JSON in about 5 seconds. */
export const NVIDIA_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';

const ITEM_TYPES: AiItemType[] = ['product', 'service', 'venue', 'catering'];
const MAX_ANSWER_TOKENS = 2000;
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
        }),
      );
    } catch (error) {
      throw new AiError(error instanceof HttpErrorResponse && error.status === 429 ? 'rate-limited' : 'failed');
    }
  }
}
