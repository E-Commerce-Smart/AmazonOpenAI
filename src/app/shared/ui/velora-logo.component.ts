// OWNER: Wadea (wadea) — the official VELORA logo. One component, used by the navbar, footer and sidebar.
//   <app-velora-logo variant="stacked" tone="dark" size="footer" />
// The pictures live in public/brand/ (cut from the official logo, transparent background).
import { Component, computed, input } from '@angular/core';

/** `letter` = the word VELORA whose first letter is the gold V mark (the navbar logo). */
export type VeloraLogoVariant = 'horizontal' | 'stacked' | 'monogram' | 'wordmark' | 'letter';
/** `light` = for a light background (plum letters). `dark` = for a dark background (ivory letters). */
export type VeloraLogoTone = 'light' | 'dark';
export type VeloraLogoSize = 'navbar' | 'mobile' | 'footer' | 'sidebar' | 'rail' | 'auth';

const MONOGRAM_SRC = '/brand/velora-monogram.webp';
const WORDMARK_PLUM_SRC = '/brand/velora-wordmark.webp';
const WORDMARK_IVORY_SRC = '/brand/velora-wordmark-ivory.webp';
// Real size of the pictures: the width is worked out from the height so nothing is stretched.
const MONOGRAM_WIDTH = 663;
const MONOGRAM_HEIGHT = 404;
const WORDMARK_WIDTH = 1016;
const WORDMARK_HEIGHT = 192;

@Component({
  selector: 'app-velora-logo',
  host: {
    '[class]': '"logo " + variant() + " size-" + size()',
    '[attr.role]': 'decorative() ? null : "img"',
    '[attr.aria-label]': 'decorative() ? null : "VELORA"',
    '[attr.aria-hidden]': 'decorative() ? "true" : null',
  },
  template: `
    @if (variant() === 'letter') {
      <img class="monogram" [src]="monogramSrc" alt="" [attr.width]="monogramWidth" [attr.height]="monogramHeight" />
      <!-- The word picture without its own V: only "ELORA" is visible through this window. -->
      <span class="word-after-v">
        <img class="wordmark" [src]="wordmarkSrc()" alt="" [attr.width]="wordmarkWidth" [attr.height]="wordmarkHeight" />
      </span>
    } @else {
      @if (variant() !== 'wordmark') {
        <img class="monogram" [src]="monogramSrc" alt="" [attr.width]="monogramWidth" [attr.height]="monogramHeight" />
      }
      @if (variant() !== 'monogram') {
        <img class="wordmark" [src]="wordmarkSrc()" alt="" [attr.width]="wordmarkWidth" [attr.height]="wordmarkHeight" />
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      flex: 0 0 auto;
      max-inline-size: 100%;
      /* The logo is a fixed picture: in Arabic (RTL) the V stays left of the word and is never mirrored. */
      direction: ltr;
      /* Heights per place; every picture keeps its own aspect ratio. */
      --mono-h: 2.75rem;
      --word-h: 1.65rem;
    }
    :host(.stacked) {
      flex-direction: column;
      justify-content: center;
      gap: 0.55rem;
    }
    :host(.horizontal) {
      gap: 0.75rem;
    }
    img {
      display: block;
      object-fit: contain;
      user-select: none;
      -webkit-user-drag: none;
    }
    .monogram {
      block-size: var(--mono-h);
      inline-size: auto;
    }
    .wordmark {
      block-size: var(--word-h);
      inline-size: auto;
    }
    /* Navbar: monogram about 44px, wordmark about 26px high (cap height near 20px). */
    :host(.size-navbar) { --mono-h: 2.75rem; --word-h: 1.65rem; }
    :host(.size-mobile) { --mono-h: 2.25rem; --word-h: 1.3rem; }
    /* Phone navbar: V + word must fit next to the menu, search, wishlist and cart icons. */
    :host(.horizontal.size-mobile) { --mono-h: 1.7rem; --word-h: 0.95rem; gap: 0.45rem; }
    /* The wordmark alone (the VELORA look): navbar, footer, sidebar and the login picture. */
    :host(.wordmark.size-navbar) { --word-h: 1.4rem; }
    :host(.wordmark.size-mobile) { --word-h: 1.2rem; }
    :host(.wordmark.size-footer) { --word-h: 1.7rem; }
    :host(.wordmark.size-sidebar) { --word-h: 1.35rem; }
    :host(.wordmark.size-auth) { --word-h: 1.8rem; }
    /* Footer: the largest brand block. */
    :host(.size-footer) { --mono-h: 6rem; --word-h: 2.7rem; }
    /*
     * The "letter" logo: the V mark stands where the V of VELORA was.
     * In the word picture (1016 x 192) the V ends at x = 189, so "ELORA" is 827 wide.
     * The mark is 1.4 times the word height and sits on the same baseline, a little under the E.
     */
    :host(.letter) { align-items: flex-end; }
    :host(.letter) .monogram { block-size: calc(var(--word-h) * 1.4); }
    .word-after-v {
      display: block;
      overflow: hidden;
      block-size: var(--word-h);
      inline-size: calc(var(--word-h) * 827 / 192);
      margin-inline-start: calc(var(--word-h) * -0.23);
    }
    .word-after-v .wordmark {
      max-inline-size: none;
      margin-inline-start: calc(var(--word-h) * -189 / 192);
    }
    :host(.letter.size-navbar) { --word-h: 1.4rem; }
    :host(.letter.size-mobile) { --word-h: 1.1rem; }
    :host(.size-footer.stacked) { gap: 0.8rem; }
    /* Expanded sidebar. */
    :host(.size-sidebar) { --mono-h: 4.5rem; --word-h: 2rem; }
    /* Collapsed sidebar rail: only the monogram, clearly bigger than the menu icons. */
    :host(.size-rail) { --mono-h: 2.7rem; }
  `,
})
export class VeloraLogoComponent {
  readonly variant = input<VeloraLogoVariant>('horizontal');
  readonly tone = input<VeloraLogoTone>('dark');
  readonly size = input<VeloraLogoSize>('navbar');
  /** True when a link or button around the logo already has the name "VELORA". */
  readonly decorative = input(false);

  protected readonly monogramSrc = MONOGRAM_SRC;
  protected readonly monogramWidth = MONOGRAM_WIDTH;
  protected readonly monogramHeight = MONOGRAM_HEIGHT;
  protected readonly wordmarkWidth = WORDMARK_WIDTH;
  protected readonly wordmarkHeight = WORDMARK_HEIGHT;
  protected readonly wordmarkSrc = computed(() => (this.tone() === 'dark' ? WORDMARK_IVORY_SRC : WORDMARK_PLUM_SRC));
}
