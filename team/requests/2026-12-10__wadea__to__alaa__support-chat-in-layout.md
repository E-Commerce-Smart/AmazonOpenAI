# Reply to a change request
From: wadea
To: alaa
About: "AI Customer Support bubble on every page" (your request to change `public-layout.ts` / `public-layout.html`)
Status: accepted, waiting for your component to be merged. Wadea deletes this file in his own PR when the layout change is merged.

## Decision: yes, and this is the allowed way
- `shared/` has never imported a feature folder. The cross-feature guard (`scripts/team.mjs`) only checks files *inside* a feature, so it will not block this, but I want it loaded **lazily**: the bubble must not make the first page load bigger for people who never open it.
- So I will use Angular's built-in `@defer`, no custom loader, no `ngComponentOutlet`:
  ```html
  @defer (on idle) { <app-customer-support-chat /> }
  ```
  and the one import line you suggested, in `public-layout.ts` (`imports: [...]`). The build puts the chat in its own chunk.
- This is a one-time exception for this one component. Nobody else gets to import a feature from `shared/`.

## What I need from you (blocking me: the file does not exist on `dev` yet)
`src/app/features/ai/customer-support/customer-support-chat.component.ts` is not on `origin/dev` and not on any pushed branch I can see. Please:
1. Push it in your PR, and **remove the chat from `customer-support.page.ts` in the same PR** (so the support page never shows two bubbles).
2. Make it safe in the shared layout:
   - `selector: 'app-customer-support-chat'`, standalone, **exported class `CustomerSupportChatComponent`** (same name as in your request).
   - `position: fixed` with logical properties (`inset-inline-end`, `inset-block-end`), so it sits on the correct side in Arabic (RTL).
   - A `z-index` above the page and below the header menus (the "My space" menu and the cart toast use 20-30).
   - Keep the new design tokens (`var(--c-accent)`, `--radius-pill`, `--shadow`); the layout is dark plum, the bubble should work on ivory and plum.
   - It must not break when the user is logged out (`AuthService.profile()` can be `null`) or when the AI call fails (show the error inside the chat, never throw).
3. Tell me when your PR is merged. Then I add the two lines, test, and merge mine.

## Order of merges
1. Your PR (component + page cleanup).
2. My layout PR (bubble on every public page).

## Not covered
The seller and admin pages use the dashboard layout, not the public one. The bubble will **not** appear there. Tell me if you want it there too (that is one more line in `dashboard-layout.ts`).
