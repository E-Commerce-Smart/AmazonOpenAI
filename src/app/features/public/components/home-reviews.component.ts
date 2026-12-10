import { afterNextRender, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { DataStateComponent } from '@shared/ui';
import { Review } from '@data/models/review.model';

@Component({
  selector: 'app-home-reviews',
  imports: [DataStateComponent],
  template: `
    <section class="reviews-section" aria-labelledby="reviews-title">
      <div class="section-head">
        <div>
          <p class="eyebrow">KIND WORDS FROM OUR COMMUNITY</p>
          <h2 id="reviews-title">What our customers say</h2>
          <p class="intro">Real feedback from people planning memorable events.</p>
        </div>
        <p class="interaction-hint"><span aria-hidden="true">↔</span><span class="desktop-hint">Move your cursor across the cards to explore</span><span class="mobile-hint">Swipe the cards to explore</span></p>
      </div>
      <app-data-state [loading]="loading()" [error]="error()" (retry)="retry.emit()">
        <div #stage class="stage" role="region" aria-label="Customer review carousel" aria-roledescription="carousel" tabindex="0" (pointerenter)="beginPointer($event)" (pointermove)="onPointerMove($event)" (pointerdown)="onPointerDown($event)" (pointerup)="onPointerUp($event)" (pointercancel)="onPointerUp($event)" (pointerleave)="endPointer()" (focusin)="pause()" (focusout)="resume()" (keydown)="onKeyDown($event)">
          @for (review of reviews(); track review.id; let i = $index) {
            <article class="review" [class]="'review ' + position(i)" [style.--x]="xFor(i) + 'px'" [style.--y]="yFor(i) + 'px'" [style.--angle]="angleFor(i) + 'deg'" [style.--scale]="scaleFor(i)" [style.--fade]="opacityFor(i)" [style.--depth]="depthFor(i)" [attr.aria-hidden]="position(i) === 'hidden'" aria-roledescription="slide">
              <div class="person">
                <span class="avatar" aria-hidden="true">{{ review.user.displayName.slice(0, 1) }}</span>
                <div><strong>{{ review.user.displayName }}</strong><small>Customer</small></div>
                <span class="quote" aria-hidden="true">“</span>
              </div>
              <blockquote>{{ review.body }}</blockquote>
              <div class="foot">
                <small class="rating" [attr.aria-label]="review.rating + ' out of 5 stars'">{{ '★'.repeat(review.rating) }}<span>{{ '★'.repeat(5 - review.rating) }}</span></small>
                <span class="tag">Event experience</span>
              </div>
            </article>
          }
        </div>
      </app-data-state>
    </section>
  `,
  styles: [`
    :host { display:block; color:#241B24; --ink:#241B24; --muted:#7A5E6B; --paper:#FAF5EE; --line:#D8C5CF; --brand:#60344E; }
    :is(h2,p,blockquote) { margin:0; } .reviews-section { margin:clamp(2.25rem,5vw,4.5rem) 0; padding:0 clamp(1rem,4.1vw,4rem); box-sizing:border-box; }
    .section-head { display:flex; align-items:end; justify-content:space-between; flex-wrap:wrap; gap:.8rem 1.2rem; margin-block-end:1.25rem; }
    h2 { max-inline-size:22ch; font:500 clamp(1.9rem,3.5vw,3.15rem)/1.08 Georgia,'Times New Roman',serif; letter-spacing:-.045em; text-wrap:balance; }
    .eyebrow { margin-block-end:.35rem; color:#60344E; font-size:.75rem; font-weight:730; letter-spacing:.15em; }
    .intro { margin-block-start:.55rem; color:var(--muted); }
    :host-context([dir='rtl']) h2 { letter-spacing:normal; }
    .interaction-hint { display:flex; align-items:center; gap:.55rem; color:var(--muted); font-size:.88rem; }
    .interaction-hint>span:first-child { display:grid; place-items:center; inline-size:2rem; block-size:2rem; border:1px solid var(--line); border-radius:50%; color:var(--brand); background:#fffdfa; font-size:1.15rem; }
    .mobile-hint { display:none; }
    .stage { position:relative; display:grid; place-items:center; min-block-size:28rem; perspective:1000px; overflow:hidden; cursor:grab; touch-action:pan-y; outline:none; }
    .stage:active { cursor:grabbing; } .stage:focus-visible { border-radius:1rem; outline:3px solid #C9A7B7; outline-offset:3px; }
    .review { position:absolute; inset-inline-start:calc(50% + var(--x,0px)); top:calc(50% + var(--y,0px)); inline-size:min(34%,26rem); min-block-size:20rem; display:flex; flex-direction:column; justify-content:space-between; padding:clamp(1.25rem,2.5vw,2rem); border:1px solid #C9A7B7; border-radius:1.6rem; background:#fffdfa; box-shadow:0 1.2rem 3.6rem #60344e1a; opacity:var(--fade,1); z-index:var(--depth,1); transform:translate(-50%,-50%) rotate(var(--angle,0deg)) scale(var(--scale,1)); transform-origin:center; transition:inset-inline-start .9s cubic-bezier(.2,.75,.25,1),top .9s cubic-bezier(.2,.75,.25,1),transform .9s cubic-bezier(.2,.75,.25,1),opacity .9s,box-shadow .4s; }
    .review.active { box-shadow:0 1.6rem 4rem #60344e26; }
    .review.hidden { opacity:0; pointer-events:none; }
    .person { display:flex; align-items:center; gap:.8rem; } .person>div { display:grid; gap:.2rem; } .person small { color:var(--muted); }
    .avatar { display:grid; place-items:center; inline-size:3.2rem; block-size:3.2rem; border-radius:50%; color:var(--brand); background:#F1E8DE; font-weight:800; }
    .quote { display:grid; place-items:center; inline-size:2.5rem; block-size:2.5rem; margin-inline-start:auto; border-radius:50%; color:var(--brand); background:#F1E8DE; font:2rem Georgia,serif; }
    blockquote { margin-block:1.25rem; color:#62525D; font-size:clamp(1rem,1.5vw,1.15rem); line-height:1.8; }
    .foot { display:flex; align-items:center; justify-content:space-between; gap:.7rem; } .rating { color:#D99337; letter-spacing:.08em; } .rating span { color:#D8C5CF; }
    .tag { padding:.4rem .75rem; border-radius:3rem; color:var(--brand); background:#F1E8DE; font-size:.78rem; font-weight:700; }
    @media(max-width:49rem) { .review { inline-size:min(56%,24rem); min-block-size:19rem; padding:1.15rem; } }
    @media(max-width:34rem) { .section-head { align-items:start; } .interaction-hint { font-size:.8rem; } .desktop-hint { display:none; } .mobile-hint { display:inline; } .stage { min-block-size:24rem; } .review { inline-size:min(78%,22rem); min-block-size:18rem; padding:1rem; } }
    @media(prefers-reduced-motion:reduce) { *,*::before,*::after { animation:none!important; transition:none!important; } }
  `],
})
export class HomeReviewsComponent {
  readonly reviews = input<Review[]>([]);
  readonly loading = input(false);
  readonly error = input('');
  readonly retry = output<void>();
  readonly carouselPosition = signal(0);
  readonly paused = signal(false);
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly destroyRef = inject(DestroyRef);
  private readonly radiusX = signal(390);
  private timer?: number;
  private pointerActive = false;
  private dragging = false;
  private pointerStartX = 0;
  private positionStart = 0;
  constructor() {
    afterNextRender(() => {
      const element = this.stage()?.nativeElement;
      if (element && typeof ResizeObserver !== 'undefined') {
        const resizeObserver = new ResizeObserver(([entry]) => {
          const width = entry.contentRect.width;
          this.radiusX.set(Math.min(430, width * (width < 560 ? .12 : .36)));
        });
        resizeObserver.observe(element);
        this.destroyRef.onDestroy(() => resizeObserver.disconnect());
      }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.paused.set(true);
        return;
      }
      this.timer = window.setInterval(() => { if (!this.paused()) this.move(1); }, 4200);
      this.destroyRef.onDestroy(() => { if (this.timer) window.clearInterval(this.timer); });
    });
  }
  private offset(index: number): number {
    const total = this.reviews().length;
    if (total < 2) return 0;
    let distance = index - this.carouselPosition();
    if (distance > total / 2) distance -= total;
    if (distance < -total / 2) distance += total;
    return distance;
  }
  private activeSlot(): number {
    return this.normalizePosition(Math.round(this.carouselPosition()));
  }
  position(index: number): 'active' | 'side' | 'hidden' {
    const offset = this.offset(index);
    if (index === this.activeSlot()) return 'active';
    return Math.abs(offset) > 4 ? 'hidden' : 'side';
  }
  xFor(index: number): number { return index === this.activeSlot() ? 0 : this.radiusX() * Math.sin(this.offset(index) * Math.PI / 8); }
  yFor(index: number): number { return index === this.activeSlot() ? -20 : -20 + 95 * (1 - Math.cos(this.offset(index) * Math.PI / 8)); }
  angleFor(index: number): number { return index === this.activeSlot() ? 0 : this.offset(index) * 2.8; }
  scaleFor(index: number): number { return index === this.activeSlot() ? 1 : Math.max(.68, 1 - Math.abs(this.offset(index)) * .075); }
  opacityFor(index: number): number { return index === this.activeSlot() ? 1 : Math.max(.18, 1 - Math.abs(this.offset(index)) * .17); }
  depthFor(index: number): number {
    let distance = index - this.activeSlot();
    const total = this.reviews().length;
    if (distance > total / 2) distance -= total;
    if (distance < -total / 2) distance += total;
    return 100 - Math.abs(distance) * 10;
  }
  pause() { this.paused.set(true); }
  resume() { if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.paused.set(false); }
  beginPointer(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || this.dragging) return;
    this.pointerActive = true;
    this.paused.set(true);
    this.pointerStartX = event.clientX;
    this.positionStart = this.carouselPosition();
  }
  onPointerMove(event: PointerEvent) {
    if (!this.pointerActive && !this.dragging) return;
    if (event.pointerType !== 'mouse' && !this.dragging) return;
    const element = this.stage()?.nativeElement;
    if (!element) return;
    const sensitivity = this.dragging ? 1 / 115 : 6 / element.clientWidth;
    const delta = (event.clientX - this.pointerStartX) * sensitivity;
    this.carouselPosition.set(this.normalizePosition(this.positionStart + delta));
  }
  onPointerDown(event: PointerEvent) {
    this.pause();
    this.dragging = true;
    this.pointerActive = true;
    this.pointerStartX = event.clientX;
    this.positionStart = this.carouselPosition();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }
  onPointerUp(event: PointerEvent) {
    this.dragging = false;
    this.pointerActive = event.pointerType === 'mouse';
    this.pointerStartX = event.clientX;
    this.positionStart = this.carouselPosition();
    if (event.pointerType !== 'mouse') this.resume();
  }
  endPointer() {
    this.pointerActive = false;
    this.dragging = false;
    this.carouselPosition.update((position) => this.normalizePosition(Math.round(position)));
    this.resume();
  }
  onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      this.move(event.key === 'ArrowRight' ? 1 : -1);
    }
  }
  private normalizePosition(position: number): number {
    const total = this.reviews().length || 1;
    return ((position % total) + total) % total;
  }
  move(direction: -1 | 1) {
    const total = this.reviews().length;
    if (total > 1) this.carouselPosition.update((position) => this.normalizePosition(position + direction));
  }
}
