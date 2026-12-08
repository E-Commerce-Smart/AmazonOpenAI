# Request: the production `/api/ai` server function (AI proxy)

- **From:** Wadea
- **To (owner of the file):** Alaa (owner of `functions/**`)
- **Files you need changed:** `functions/**` (new function), `firebase.json` rewrite only if you need one (ask me, I own it)
- **Date:** 2026-12-09
- **Blocking?** No for the team (everyone works with the dev proxy or the mock AI). Yes for putting the real AI on the live site.
- **Status:** open

## What and why

In development the website calls `POST /api/ai`, and the dev proxy (`proxy.conf.mjs`) adds the secret AI key and forwards the call to NVIDIA. The key comes from a local `.env` file and is never in the Angular code.

On the live site there is no dev proxy. A key placed in Angular code would be public, so a small server function must do the same job. Please add it next to your SMTP function.

## Exact behaviour wanted (same as the dev proxy)

1. HTTPS function reachable at `/api/ai` (Firebase Hosting rewrite to the function; tell me if you need `firebase.json` changed and I will do it).
2. Accept `POST` with a JSON body, forward it **unchanged** to `https://integrate.api.nvidia.com/v1/chat/completions` with the header `Authorization: Bearer <NVIDIA_API_KEY>`, and return the answer and status code unchanged (the browser code handles `429` as "rate-limited").
3. The key is a **server secret** (`firebase functions:secrets:set NVIDIA_API_KEY`). Never in code, never in the repo, never in the browser.
4. Only signed-in users: check the Firebase ID token (`Authorization` header from the browser or a cookie, your choice; tell Wadea and I will add it to `AiHttpInterceptor` in `core/ai` if the browser must send it).
5. Safety limits: reject bodies bigger than about 6 MB (pictures are sent as small JPEGs), allow only `POST`, and keep a simple per-user rate limit (for example 30 calls per minute).
6. Do not log the request body or the key.

## What the browser sends (for reference)

`{ "model": "nvidia/nemotron-3.5-super-vl-120b-a12b", "messages": [...], "max_tokens": N, "temperature": T }`  
(see `src/app/core/ai/nvidia-ai.provider.ts`; `environment.aiApiUrl = '/api/ai'`).

## Needs from Wadea (not from you)

- Firebase **Blaze** plan (needed for Cloud Functions with outbound network calls). I decide and set this up.
- The AI key itself: I will set it as the server secret. Please do not ask anyone to paste it in chat or in a file.

## Done when

- `POST /api/ai` on the deployed site returns a model answer for a signed-in user and `401` for a visitor.
- No key anywhere in the repository (`git grep nvapi` finds nothing).
