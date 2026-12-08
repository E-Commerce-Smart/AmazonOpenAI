# How to build an AI feature (one page)

Your feature lives in `src/app/features/ai/<slug>/`. You only write **a prompt file** and **a page**. Never call a model directly, never put a key in the code, never edit `core/ai` (ask Wadea with a request file).

Everything comes from one import: `import { AiGateway, AiError, type AiPrompt } from '@core/ai';`

## What the gateway does for you

size check → max 10 calls per minute per user → provider with a 30 s timeout → **removes every suggested item that does not exist in the catalog** → saves the call in `aiRuns`. If something fails it throws an `AiError` whose `message` is already written for the user.

Until a real model is connected, the **mock provider** answers, so you can finish your page today. It returns the `mockAnswer` from your prompt file and real catalog items.

## 1. The prompt file `<slug>.prompt.ts` (yours)

```ts
import type { AiPrompt } from '@core/ai';

export interface BudgetInput { guests: number; budget: number; }
export interface BudgetOutput { parts: Array<{ name: string; amount: number }>; }

export const budgetPrompt: AiPrompt<BudgetInput, BudgetOutput> = {
  feature: 'budget-planner',
  system: 'You plan event budgets. Answer ONLY with JSON: {"parts":[{"name":"string","amount":number}]}.',
  buildPrompt: (input) => `Plan a budget of ${input.budget} JOD for ${input.guests} guests.`,
  parse(raw) {
    const parts = (raw as BudgetOutput)?.parts;
    if (!Array.isArray(parts)) throw new Error('parts is missing');
    return { parts };
  },
  // shown while the mock provider is used
  mockAnswer: (input) => ({ parts: [{ name: 'Venue', amount: input.budget * 0.5 }, { name: 'Catering', amount: input.budget * 0.5 }] }),
};
```

Rules: money, dates and quantities are **calculated in your code**, never trusted from the model. Keep the prompt in your folder only.

## 2. The page (yours)

```ts
private readonly ai = inject(AiGateway);
readonly result = signal<BudgetOutput | null>(null);
readonly error = signal('');
readonly loading = signal(false);

async plan(input: BudgetInput) {
  this.loading.set(true);
  this.error.set('');
  try {
    const answer = await this.ai.runJson(budgetPrompt, input);   // answer.data, answer.suggestedItems
    this.result.set(answer.data);
  } catch (error) {
    this.error.set(error instanceof AiError ? error.message : 'Something went wrong.');
  } finally {
    this.loading.set(false);
  }
}
```

Template: wrap it in `<app-data-state [loading]="loading()" [error]="error()">` (from `@shared/ui`), show the answer in `<app-ai-result-card title="..." [items]="answer.suggestedItems" actionLabel="Add to cart" (itemAction)="add($event)" />`, and use `<app-ai-chat-box>` for chat features. Both come from `@core/ai`.

## 3. Always

- The user **confirms** before anything is saved, bought or booked (use `app-confirm-dialog`). The result card already shows "AI suggestion — check before you rely on it".
- Add data through repositories only (cart, requirements, drafts).
- Images: `const picture = await prepareImage(file)` (max 1024 px) and pass `[picture]` as the third argument of `runJson`.
- Keep your `/ai/<slug>` URL and its query parameters (`?event=`, `?product=`) stable: other pages link to it with `<app-ai-slot>`.
- Write a test: call your `parse` with a good and a bad answer.

## 4. The real model (already connected for development)

`environment.aiProvider` is `'nvidia'`: answers come from the NVIDIA model `nvidia/nemotron-3.5-super-vl-120b-a12b` (text, images and JSON). Set it to `'mock'` to work without network.

- **One-time setup on your computer:** copy `.env.example` to `.env` and paste the test key (ask Wadea). Then run `npm start`. The dev proxy (`proxy.conf.mjs`) adds the key; the key is never in the Angular code and `.env` is never committed.
- Without the key every AI call fails with the friendly "AI is not available" message; use `'mock'` if you only want demo answers.
- A real answer takes about 5 to 15 seconds: show a loading state (the gateway gives up after 30 s).
- The real site needs a server function at `/api/ai` doing what the proxy does (Wadea / Alaa, Blaze plan).
- To add another provider: implement `AiProvider` (see `nvidia-ai.provider.ts`) and change the factory of `AI_PROVIDER` in `ai-gateway.service.ts`.
