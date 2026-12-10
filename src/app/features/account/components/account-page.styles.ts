// Look shared by the three account pages (cards, buttons, text). Only CSS variables from the design tokens are used,
// so the pages follow the site colours automatically when the tokens change.
export const ACCOUNT_PAGE_STYLES = `
  .page { max-width: 52rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }

  /* Cards */
  .panel {
    border: 1px solid var(--c-border);
    border-radius: 1rem;
    background: var(--c-surface);
    box-shadow: var(--shadow);
    padding: var(--space-4);
    margin-block-end: var(--space-4);
  }
  .panel h2 { margin: 0 0 var(--space-2); font-size: 1.35rem; line-height: 1.3; }
  .panel h3 { margin: 0 0 var(--space-1); font-size: 1.1rem; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }

  /* Text */
  .muted { color: var(--c-muted); font-size: 0.9rem; }
  .ok { color: var(--c-success); font-weight: 600; }
  .problem { color: var(--c-danger); font-weight: 600; }

  /* Buttons: primary = filled, outline = border only, danger = red outline */
  button { border-radius: 999px; font-weight: 600; padding: 0.5rem 1.2rem; }
  .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  .outline { background: transparent; color: var(--c-accent); border: 1.5px solid var(--c-accent); }
  .danger { background: transparent; color: var(--c-danger); border: 1.5px solid var(--c-danger); }
  .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
`;
