// OWNER: Wadea (wadea) — shared UI kit. Read-only stars.   <app-rating-stars [value]="product.rating.average" [showNumber]="true" />
import { Component, computed, input } from '@angular/core';

/** Number of filled stars for a rating (rounded to the nearest whole star, kept between 0 and max). */
export function filledStars(value: number, max = 5): number {
  return Math.min(max, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));
}

@Component({
  selector: 'app-rating-stars',
  template: `
    <span class="stars" role="img" [attr.aria-label]="label()">
      @for (s of stars(); track $index) { <span class="star" [class.on]="s" [style.animation-delay.ms]="$index * 60">★</span> }
      @if (showNumber()) { <span class="num">{{ value().toFixed(1) }}</span> }
    </span>
  `,
  styles: `
    .stars { display: inline-flex; align-items: center; gap: 1px; color: var(--c-border); }
    /* the stars pop in one after the other */
    .star { animation: star-pop 300ms var(--ease) backwards; }
    .on { color: var(--c-star); }
    @keyframes star-pop { from { opacity: 0; transform: scale(.3) rotate(-30deg); } }
    .num { margin-inline-start: var(--space-2); color: var(--c-muted); font-size: var(--fs-sm); }
  `,
})
export class RatingStarsComponent {
  readonly value = input(0);
  readonly max = input(5);
  readonly showNumber = input(false);
  protected readonly stars = computed(() => {
    const filled = filledStars(this.value(), this.max());
    return Array.from({ length: this.max() }, (_, i) => i < filled);
  });
  protected readonly label = computed(() => `${this.value()} out of ${this.max()} stars`);
}
