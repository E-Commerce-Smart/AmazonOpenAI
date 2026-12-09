# Change request

- **From:** `wadea`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** `src/app/features/ai/image-enhancer/image-enhancer.page.ts` and `image-enhancer.page.html`
- **What and why:** The real AI now answers the image enhancer with a NEW picture drawn by an image model (flux.2-klein-4b), not an edit of the user's photo (the hosted model cannot take our own photos). `answer.data` is now `{ imageUrl, description, isGenerated: true, notice }`. The page already shows `imageUrl`, but it must also tell the user the picture is generated, so nobody lists it as a real photo of the product.
- **Exact change wanted:**
  1. Read the extra fields: `gateway.run<{ imageUrl?: string; notice?: string }>(...)` and keep `answer.data.notice` in a signal (`readonly notice = signal('')`; set it after a successful run, clear it in `choose()`/`run()`).
  2. In the template, under the before/after slider, add `@if (notice()) { <p role="note">{{ notice() }}</p> }`.
  3. Optional: the "Before and after" slider compares two different pictures now, so the copy "Enhanced comparison preview" can become "AI-generated picture".
- **Blocking?** no — the page works as it is; this is only the honesty notice.
- **Status:** open
