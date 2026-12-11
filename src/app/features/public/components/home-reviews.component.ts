import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, output, signal } from '@angular/core';
import { Review } from '@data/models/review.model';
import { DataStateComponent } from '@shared/ui';

const rotationTime = 2400;

@Component({
  selector: 'app-home-reviews',
  imports: [DataStateComponent],
  styleUrl: './home-reviews.component.scss',
  template: `
    <section class="reviews-section" aria-labelledby="reviews-title">
      <header class="section-head">
        <div>
          <p class="eyebrow">Kind words from our community</p>
          <h2 id="reviews-title">What our customers say</h2>
          <p class="intro">Real feedback from people planning memorable events.</p>
        </div>
        @if (reviews().length > 1) {
          <p id="reviews-hint" class="interaction-hint">
            <span class="hint-icon" aria-hidden="true">↔</span>
            <span class="desktop-hint">Move your mouse left or right to explore</span>
            <span class="mobile-hint">Swipe left or right to explore</span>
            <span class="sr-only">You can also use the left and right arrow keys.</span>
          </p>
        }
      </header>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="!reviews().length"
        emptyTitle="No reviews yet" (retry)="retry.emit()">
        <div class="stage" role="region" aria-label="Customer reviews" aria-roledescription="carousel"
          [class.rotating]="isAutoplaying()" [style.--rotation-time]="rotationTime + 'ms'"
          [attr.aria-describedby]="reviews().length > 1 ? 'reviews-hint' : null"
          [attr.tabindex]="reviews().length > 1 ? 0 : null"
          (pointerenter)="startMouse($event)" (pointermove)="moveMouse($event)" (pointerleave)="mouseOrigin = null"
          (pointerdown)="startSwipe($event)" (pointerup)="finishSwipe($event)" (pointercancel)="swipeOrigin.set(null)"
          (focusin)="enterStageFocus($event)" (focusout)="leaveStageFocus($event)"
          (keydown)="onKeyDown($event)">
          @for (slide of slides(); track slide.review.id) {
            @let review = slide.review;
            <article class="review" [attr.data-slot]="slide.slot" [attr.aria-hidden]="slide.slot === 0 ? null : true"
              role="group" aria-roledescription="slide">
              <header class="person">
                <span class="avatar" aria-hidden="true">{{ review.user.displayName.trim().slice(0, 1) }}</span>
                <div>
                  <strong>{{ review.user.displayName }}</strong>
                  <span>Customer</span>
                </div>
                <span class="quote" aria-hidden="true">“</span>
              </header>
              <blockquote [attr.inert]="slide.slot === 0 ? null : ''" dir="auto">
                @if (review.title) {
                  <strong class="review-title">{{ review.title }}</strong>
                }
                {{ review.body }}
              </blockquote>
              <footer class="review-footer">
                <span class="rating" role="img" [attr.aria-label]="review.rating + ' out of 5 stars'">
                  @for (star of stars; track star) {
                    <span [class.filled]="star <= review.rating" aria-hidden="true">★</span>
                  }
                </span>
                <span class="score" aria-hidden="true">{{ review.rating }} / 5</span>
              </footer>
            </article>
          }
        </div>
        @if (reviews().length > 1) {
          <div class="carousel-status">
            <p class="progress" [attr.aria-live]="isAutoplaying() ? 'off' : 'polite'">
              <span class="sr-only">Review </span>{{ activeIndex() + 1 }}<span aria-hidden="true"> / </span>
              <span class="sr-only"> of </span>{{ reviews().length }}
            </p>
            @if (motionAllowed()) {
              <button type="button" class="autoplay-toggle" aria-label="Pause automatic review rotation"
                [attr.aria-pressed]="autoplayPaused()" (click)="autoplayPaused.set(!autoplayPaused())">
                <span aria-hidden="true">{{ autoplayPaused() ? '▶' : 'Ⅱ' }}</span>
              </button>
            }
          </div>
        }
      </app-data-state>
    </section>
  `,
})
export class HomeReviewsComponent {
  readonly reviews = input<Review[]>([]);
  readonly loading = input(false);
  readonly error = input('');
  readonly retry = output<void>();
  readonly stars = [1, 2, 3, 4, 5];
  readonly rotationTime = rotationTime;
  readonly autoplayPaused = signal(false);
  readonly motionAllowed = signal(false);
  readonly stageFocused = signal(false);
  readonly swipeOrigin = signal<{ id: number; x: number; y: number } | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly inView = signal(false);
  private readonly manualInput = signal(false);
  private manualTimer?: number;
  private readonly selectedIndex = signal(0);
  readonly isAutoplaying = computed(() => this.motionAllowed() && this.inView() &&
    this.reviews().length > 1 && !this.loading() && !this.error() && !this.autoplayPaused() &&
    !this.manualInput() && !this.stageFocused() && !this.swipeOrigin());
  readonly activeIndex = computed(() => this.selectedIndex() % (this.reviews().length || 1));
  readonly slides = computed(() => {
    const reviews = this.reviews();
    return reviews.map((review, index) => {
      const forward = (index - this.activeIndex() + reviews.length) % reviews.length;
      const distance = forward > reviews.length / 2 ? forward - reviews.length : forward;
      if (distance < -2) return { review, slot: 'hidden-left' };
      if (distance > 2) return { review, slot: 'hidden-right' };
      return { review, slot: distance };
    });
  });

  mouseOrigin: number | null = null;

  constructor() {
    afterNextRender(() => {
      const section = this.host.nativeElement;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const updateMotion = () => this.motionAllowed.set(!reducedMotion.matches);
      updateMotion();
      reducedMotion.addEventListener('change', updateMotion);
      this.destroyRef.onDestroy(() => reducedMotion.removeEventListener('change', updateMotion));

      if (typeof IntersectionObserver === 'undefined') {
        this.inView.set(true);
        return;
      }

      const observer = new IntersectionObserver(([entry]) => {
        this.inView.set(entry.isIntersecting && entry.intersectionRatio >= .15);
      }, { threshold: .15 });
      observer.observe(section);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });

    effect((onCleanup) => {
      if (!this.isAutoplaying()) return;
      const rotate = () => {
        if (this.isAutoplaying() && !document.hidden) this.advance(1);
      };
      const firstFrame = window.requestAnimationFrame(rotate);
      const timer = window.setInterval(rotate, this.rotationTime);
      onCleanup(() => {
        window.cancelAnimationFrame(firstFrame);
        window.clearInterval(timer);
      });
    });
    this.destroyRef.onDestroy(() => {
      if (this.manualTimer !== undefined) window.clearTimeout(this.manualTimer);
    });
  }

  enterStageFocus(event: FocusEvent) {
    const target = event.target;
    this.stageFocused.set(target instanceof HTMLElement &&
      (target !== event.currentTarget || target.matches(':focus-visible')));
  }

  leaveStageFocus(event: FocusEvent) {
    const stage = event.currentTarget as HTMLElement;
    this.stageFocused.set(event.relatedTarget instanceof Node && stage.contains(event.relatedTarget));
  }

  startMouse(event: PointerEvent) {
    if (event.pointerType === 'mouse') this.mouseOrigin = event.clientX;
  }

  moveMouse(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || this.reviews().length < 2) return;
    const stage = event.currentTarget as HTMLElement;
    const focused = stage.ownerDocument.activeElement;
    if (focused !== stage && stage.contains(focused)) {
      this.mouseOrigin = event.clientX;
      return;
    }
    const origin = this.mouseOrigin ?? event.clientX;
    this.mouseOrigin = origin;
    const threshold = Math.max(70, Math.min(180, stage.clientWidth * .16));
    const distance = event.clientX - origin;
    if (Math.abs(distance) < threshold) return;

    this.mouseOrigin = event.clientX;
    this.holdRotation();
    this.advance(distance < 0 ? 1 : -1);
  }

  startSwipe(event: PointerEvent) {
    if (event.pointerType === 'mouse' || !event.isPrimary || this.reviews().length < 2) return;
    this.swipeOrigin.set({ id: event.pointerId, x: event.clientX, y: event.clientY });
  }

  finishSwipe(event: PointerEvent) {
    const start = this.swipeOrigin();
    if (!start || start.id !== event.pointerId) return;
    this.swipeOrigin.set(null);

    const horizontal = event.clientX - start.x;
    const vertical = event.clientY - start.y;
    if (Math.abs(horizontal) < 42 || Math.abs(horizontal) <= Math.abs(vertical)) return;
    this.holdRotation();
    this.advance(horizontal < 0 ? 1 : -1);
  }

  onKeyDown(event: KeyboardEvent) {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    this.advance(event.key === 'ArrowRight' ? 1 : -1);
  }

  private advance(direction: -1 | 1) {
    const count = this.reviews().length;
    if (count < 2) return;
    this.selectedIndex.set((this.activeIndex() + direction + count) % count);
  }

  private holdRotation() {
    this.manualInput.set(true);
    window.clearTimeout(this.manualTimer);
    this.manualTimer = window.setTimeout(() => this.manualInput.set(false), this.rotationTime);
  }
}
