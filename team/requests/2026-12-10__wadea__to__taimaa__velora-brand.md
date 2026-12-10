# Change request

- **From:** `wadea`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** `src/app/features/public/pages/home/home.page.html` (+ its `.scss`), and the page titles in `src/app/features/public/public.routes.ts`
- **What and why:** The website is now called **VELORA**, with the official ribbon-V logo. The shared navbar, footer and sidebar (my files) already use it. Your home page still has its own small "VELORA" lockup in the hero, and the browser-tab titles in `public.routes.ts` still say "VenueKit | ...".
- **Exact change wanted:**
  1. In the home hero, replace the drawn lockup (the `velora-lockup` link with its svg and text) with the shared logo:
     ```html
     <app-velora-logo variant="horizontal" tone="dark" size="navbar" />
     ```
     and import it: `import { VeloraLogoComponent } from '@shared/ui';` (add it to the component `imports`). Because the navbar now floats over the top of the hero, you may also remove the lockup altogether so the logo is not shown twice.
  2. In `public.routes.ts`, change the page titles from `VenueKit | ...` to `VELORA | ...`.
  3. Fix your GitHub username in `team/profiles/taimaa.json`: GitHub says `taimaafreahat` does not exist. Then ask me to run `npm run gen` so CODEOWNERS gets your real name.
- **After your change:** nothing for me to do.
- **Blocking?** no — everything works without it, only the old name is still visible on the home page and in the tab title.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
