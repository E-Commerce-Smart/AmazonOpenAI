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
    .eyebrow { margin: 0 0 var(--space-1); font-size: .75rem; font-weight: 800; letter-spacing: .15em; text-transform: uppercase; color: var(--c-eyebrow); }
    h1 { margin: 0; font-size: clamp(1.75rem, 3vw, 2.5rem); font-weight: 400; color: var(--c-heading); }
    .sub { margin: var(--space-1) 0 0; color: var(--c-muted); }
    .actions { display: flex; gap: var(--space-2); align-items: center; }
    /* hero: same gradient as the AI pages (Deep Mauve to Dark Plum, a soft Champagne Gold glow in the corner) */
    .hero { align-items: center; padding: var(--space-4); border-radius: var(--radius-xl); color: #faf5ee; background: radial-gradient(circle at 90% 0%, rgb(244 190 130 / 0.35), transparent 55%), linear-gradient(135deg, #3a2230, #60344e); box-shadow: var(--shadow); }
    .hero h1 { color: #faf5ee; font-family: var(--font-heading); }
    .hero .sub { color: rgb(250 245 238 / 0.8); }
    .hero .actions ::ng-deep a { color: var(--c-gold); }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  /** A short line above the title (optional). */
  readonly eyebrow = input('');
  readonly hero = input(false, { transform: (value: boolean | string) => value === '' || value === true || value === 'true' });
}
