# Change request

- **From:** `wadea`
- **To (owner of the file):** `alaa`
- **Files you need changed:** `src/app/features/ai/customer-support/customer-support-chat.component.ts` (the floating chat bubble and its window)
- **What and why:** The chat works, but it still looks like a default widget next to the new VELORA navbar and footer: a flat gold (or flat mauve) header slab, a flat disc for the bubble with a "×" letter, and plain default buttons. This change only restyles it with the VELORA palette. No logic, no data, no prompt changes. It was tried live in the browser (dark and light mode) before writing this.
- **Exact change wanted:**
  1. **Replace the whole `styles` block** of the component with the one below. It uses the VELORA colours (Dark Plum, Deep Mauve, Champagne Gold, Warm Ivory) and the existing theme variables (`--c-bg`, `--c-surface`, `--c-surface-2`, `--c-border`, `--c-text`, `--c-muted`, `--c-accent`, `--c-danger`), so it works in light and dark mode.
  2. **Template, 2 small edits** (accessibility, because the Send text becomes an arrow icon and the open-state "×" becomes an icon):
     - In the launcher, replace `<span aria-hidden="true">×</span>` with
       ```html
       <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6" /></svg>
       ```
     - On the Send button add `aria-label="Send message"` and replace the text `Send` with
       ```html
       <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
       ```
  3. **The new `styles` block:**
     ```css
     :host {
       position: fixed;
       inset-block-end: 1.25rem;
       inset-inline-end: 1.25rem;
       z-index: 900;
       display: flex;
       flex-direction: column;
       align-items: flex-end;
       gap: 0.9rem;
     }

     /* The round bubble: plum with a gold ring and a gold icon. On hover it fills with gold. */
     .launcher {
       inline-size: 3.75rem;
       block-size: 3.75rem;
       padding: 0;
       display: grid;
       place-items: center;
       border-radius: 50%;
       border: 1px solid rgb(244 190 130 / 0.6);
       background: linear-gradient(145deg, #6a3a57 0%, #3a2236 60%, #241b24 100%);
       color: #f4be82;
       box-shadow: 0 0.9rem 2rem rgb(36 27 36 / 0.5), inset 0 1px 0 rgb(255 255 255 / 0.12);
       transition: transform 0.2s ease, background 0.2s ease, color 0.2s ease;
     }
     .launcher:hover {
       transform: translateY(-2px) scale(1.04);
       background: #f4be82;
       color: #3a2230;
     }

     /* The chat window */
     .chat {
       inline-size: min(23.5rem, calc(100vw - 2rem));
       block-size: min(32rem, 70vh);
       display: flex;
       flex-direction: column;
       overflow: hidden;
       border: 1px solid rgb(244 190 130 / 0.28);
       border-radius: 1.6rem;
       background: var(--c-surface);
       box-shadow: 0 1.4rem 3rem rgb(36 27 36 / 0.45);
       animation: chat-in var(--speed) var(--ease) backwards;
     }
     @keyframes chat-in { from { opacity: 0; transform: translateY(12px) scale(0.98); } }

     /* Header: plum gradient, the VELORA monogram in a gold ring, serif title, small gold status dot. */
     .chat-head {
       display: flex;
       align-items: center;
       gap: 0.75rem;
       padding: 1rem 1.1rem;
       border-block-end: 1px solid rgb(244 190 130 / 0.35);
       background: linear-gradient(120deg, #60344e 0%, #3a2236 100%);
       color: #faf5ee;
     }
     .chat-head::before {
       content: '';
       flex: 0 0 auto;
       inline-size: 2.6rem;
       block-size: 2.6rem;
       border-radius: 50%;
       background: #faf5ee url('/brand/velora-monogram.webp') center / 76% no-repeat;
       box-shadow: 0 0 0 2px #f4be82;
     }
     .chat-head div { flex: 1; display: flex; flex-direction: column; line-height: 1.3; }
     .chat-head strong { font-family: var(--font-heading); font-size: 1.02rem; }
     .chat-head span {
       display: inline-flex;
       align-items: center;
       gap: 0.4rem;
       color: #c9a7b7;
       font-size: 0.8rem;
     }
     .chat-head span::before {
       content: '';
       inline-size: 0.5rem;
       block-size: 0.5rem;
       border-radius: 50%;
       background: #f4be82;
     }
     .icon {
       inline-size: 2.1rem;
       block-size: 2.1rem;
       padding: 0;
       display: grid;
       place-items: center;
       border-color: transparent;
       border-radius: 50%;
       background: transparent;
       color: #faf5ee;
       font-size: 1.3rem;
       line-height: 1;
     }
     .icon:hover { background: rgb(255 255 255 / 0.12); }

     /* Messages */
     .chat-body {
       flex: 1;
       overflow-y: auto;
       display: flex;
       flex-direction: column;
       gap: 0.6rem;
       padding: 1rem;
       background: var(--c-bg);
     }
     .note {
       margin: 0;
       padding: 0.5rem 0.7rem;
       border-radius: 0.8rem;
       background: var(--c-surface-2);
       color: var(--c-muted);
       font-size: 0.8rem;
       text-align: center;
     }
     .bubble {
       margin: 0;
       max-inline-size: 85%;
       padding: 0.55rem 0.9rem;
       border: 1px solid var(--c-border);
       border-radius: 1.1rem;
       border-end-start-radius: 0.3rem;
       background: var(--c-surface);
       color: var(--c-text);
       box-shadow: 0 1px 2px rgb(36 27 36 / 0.08);
       line-height: 1.5;
       white-space: pre-wrap;
       overflow-wrap: anywhere;
     }
     .bubble.mine {
       align-self: flex-end;
       border-color: transparent;
       border-end-start-radius: 1.1rem;
       border-end-end-radius: 0.3rem;
       background: #60344e;
       color: #faf5ee;
     }
     .typing { color: var(--c-muted); font-style: italic; }
     .problem { margin: 0; color: var(--c-danger); font-size: 0.9rem; }
     .button {
       align-self: flex-start;
       padding: 0.4rem 1rem;
       border-radius: 999px;
       background: #f4be82;
       color: #3a2230;
       font-weight: 700;
       text-decoration: none;
     }

     /* Footer: input and a round gold send button */
     .chat-foot {
       display: grid;
       gap: 0.5rem;
       padding: 0.7rem 1rem 1rem;
       border-block-start: 1px solid var(--c-border);
       background: var(--c-surface);
     }
     .human { color: var(--c-accent); font-size: 0.85rem; font-weight: 600; }
     form { display: flex; gap: 0.5rem; }
     input {
       flex: 1;
       min-inline-size: 0;
       padding: 0.6rem 1rem;
       border: 1px solid var(--c-border);
       border-radius: 999px;
       background: var(--c-bg);
     }
     input:focus-visible { outline: 2px solid #f4be82; outline-offset: 1px; }
     .send {
       inline-size: 2.6rem;
       block-size: 2.6rem;
       padding: 0;
       display: grid;
       place-items: center;
       border-color: transparent;
       border-radius: 50%;
       background: #f4be82;
       color: #3a2230;
     }
     .send:hover:not(:disabled) { background: #ffd5a9; }
     .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }

     @media (prefers-reduced-motion: reduce) {
       .launcher, .chat { transition: none; animation: none; }
       .launcher:hover { transform: none; }
     }
     ```
- **After your change:** open the chat on any page in light and in dark mode, and check the bubble, the header, a long answer, the error line, and a phone width. Then tell me; nothing else is needed from me.
- **Blocking?** no — the chat works as it is; this is only the look.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
