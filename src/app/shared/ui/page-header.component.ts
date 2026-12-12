// OWNER: Wadea (wadea) — shared UI kit.
// Page title + optional subtitle; anything you put inside the tag (buttons, links) is shown on the right.
//   <app-page-header title="My Events" subtitle="All your events"> <a routerLink="/events/new">Create</a> </app-page-header>
// Add `hero` for the calm gradient banner (plum with a gold glow) that the AI pages and the shop pages use.
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  template: `
    <header class="head" [class.hero]="hero()">
      <div>
        @if (eyebrow()) { <p class="eyebrow">{{ eyebrow() }}</p> }
        <h1>{{ title() }}</h1>
        @if (subtitle()) { <p class="sub">{{ subtitle() }}</p> }
      </div>
      <div class="actions"><ng-content /></div>
    </header>
  `,
  styles: `
    .head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; margin-block-end: var(--space-4); animation: slide-in var(--speed) var(--ease) backwards; }
    @keyframes slide-in { from { opacity: 0; transform: translateY(-8px); } }
    .eyebrow { margin: 0 0 var(--space-2); color: var(--c-eyebrow); font-size: var(--fs-xs); font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
    /* same size and weight as .v-title in styles/_velora.scss, so every page title looks the same */
    h1 { margin: 0; font-size: clamp(var(--fs-2xl), 3.4vw, var(--fs-3xl)); font-weight: 400; line-height: 1.1; letter-spacing: -.015em; color: var(--c-heading); }
    .sub { margin: var(--space-2) 0 0; color: var(--c-muted); font-size: var(--fs-lg); }
    .actions { display: flex; gap: var(--space-2); align-items: center; }
    /* hero: same gradient as the AI pages (Deep Mauve to Dark Plum, a soft Champagne Gold glow in the corner) */
    /* hero: the same plain serif title, with a thin line under it (no banner: the VELORA look is calm) */
    .hero { align-items: flex-end; padding-block-end: var(--space-3); border-block-end: 1px solid var(--c-border); }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  /** A small uppercase line above the title, for example the section name. */
  readonly eyebrow = input('');
  readonly hero = input(false, { transform: (value: boolean | string) => value === '' || value === true || value === 'true' });
}
