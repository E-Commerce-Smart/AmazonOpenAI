// Feature-local component of "Login & register" (Eyad). The dark plum stage of both pages.
// Its content (the form) is the "letter" of a velvet envelope: the first time in a browser session the envelope opens by itself
// (or when the person clicks it, or presses a key), then the letter grows into the card. After that the card is a normal part of the page.
// The opening is skipped at once when the browser asks for less motion, cannot animate, or already showed it in this session.
import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';

type Phase = 'closed' | 'opening' | 'done';

const INTRO_SEEN_KEY = 'smart-event.auth-intro-seen';
const AUTO_OPEN_MS = 3200;
const SPARK_COUNT = 30;
const EASE = {
  out: 'cubic-bezier(.22,1,.36,1)',
  soft: 'cubic-bezier(.16,1,.3,1)',
  inout: 'cubic-bezier(.65,0,.25,1)',
};

const sleep = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

/** The wavy edge of the wax seal, as the text of an SVG path. */
function buildSealPath(): string {
  const points = 72;
  let path = '';
  for (let index = 0; index <= points; index++) {
    const angle = (index / points) * Math.PI * 2;
    const radius = 44 + 2.3 * Math.sin(angle * 11) + 1.4 * Math.sin(angle * 5 + 1.2) + 0.8 * Math.sin(angle * 17);
    const x = (50 + Math.cos(angle) * radius).toFixed(2);
    const y = (50 + Math.sin(angle) * radius).toFixed(2);
    path += `${index === 0 ? 'M' : 'L'}${x} ${y}`;
  }
  return `${path}Z`;
}

function canPlayIntro(): boolean {
  if (typeof HTMLElement.prototype.animate !== 'function') return false; // old browsers and the test environment
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(INTRO_SEEN_KEY) === null;
  } catch {
    return false; // storage blocked: do not play it again and again
  }
}

/**
 * With a <base href> the browsers read `url(#gradient)` as a link to another page and draw nothing.
 * This points every such reference to the current page, so the envelope art shows everywhere.
 */
function pointSvgReferencesToThisPage(root: HTMLElement): void {
  const page = window.location.href.split('#')[0];
  root.querySelectorAll('svg *').forEach((element) => {
    for (const name of ['fill', 'stroke', 'filter', 'clip-path']) {
      const value = element.getAttribute(name);
      if (value?.startsWith('url(#')) element.setAttribute(name, `url(${page}${value.slice(4)}`);
    }
    const link = element.getAttribute('href');
    if (link?.startsWith('#')) element.setAttribute('href', page + link);
  });
}

@Component({
  selector: 'app-auth-stage',
  templateUrl: './auth-stage.component.html',
  styleUrl: './auth-stage.component.scss',
  host: { '[class.is-open]': "phase() === 'done'" },
})
export class AuthStageComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tiltBox = viewChild.required<ElementRef<HTMLElement>>('tilt');
  private readonly envelope = viewChild.required<ElementRef<HTMLElement>>('envelope');
  private readonly letter = viewChild.required<ElementRef<HTMLElement>>('letter');
  private readonly card = viewChild.required<ElementRef<HTMLElement>>('card');
  private readonly cover = viewChild.required<ElementRef<HTMLElement>>('cover');
  private readonly sheen = viewChild.required<ElementRef<HTMLElement>>('sheen');
  private readonly formSide = viewChild.required<ElementRef<HTMLElement>>('formSide');
  private readonly flap = viewChild.required<ElementRef<HTMLElement>>('flap');
  private readonly seal = viewChild.required<ElementRef<HTMLElement>>('seal');
  private readonly hint = viewChild.required<ElementRef<HTMLElement>>('hint');
  private readonly fx = viewChild.required<ElementRef<HTMLElement>>('fx');
  private readonly back = viewChild.required<ElementRef<HTMLElement>>('back');
  private readonly pocket = viewChild.required<ElementRef<HTMLElement>>('pocket');
  private readonly shadow = viewChild.required<ElementRef<HTMLElement>>('shadow');
  private readonly aura = viewChild.required<ElementRef<HTMLElement>>('aura');

  protected readonly sealPath = buildSealPath();
  /** closed = the envelope waits, opening = it is moving, done = the card is part of the page. */
  protected readonly phase = signal<Phase>(canPlayIntro() ? 'closed' : 'done');

  private autoOpenTimer: ReturnType<typeof setTimeout> | undefined;
  private frameId = 0;
  private isDestroyed = false;
  // The envelope floats a little and follows the pointer: these are the numbers of that movement.
  private floatAmount = 1;
  private targetX = 0;
  private targetY = 0;
  private currentX = 0;
  private currentY = 0;
  private readonly startedAt = performance.now();

  private readonly onPointerMove = (event: PointerEvent) => {
    if (this.phase() !== 'closed') return;
    this.targetX = (event.clientX / window.innerWidth - 0.5) * 10;
    this.targetY = (event.clientY / window.innerHeight - 0.5) * 8;
  };
  private readonly onKeyDown = () => void this.open(); // keyboard users must not wait for the envelope
  private readonly onResize = () => this.placeLetterInsideEnvelope();

  constructor() {
    afterNextRender(() => this.start());
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected onSealClick(event: Event): void {
    event.stopPropagation();
    void this.open();
  }

  /** Opens the envelope (the click on the envelope or the seal, a key press, or the timer). */
  protected async open(): Promise<void> {
    if (this.phase() !== 'closed') return;
    this.phase.set('opening');
    clearTimeout(this.autoOpenTimer);
    this.targetX = 0;
    this.targetY = 0;
    this.rememberIntroWasSeen();
    this.hint().nativeElement.classList.add('gone');
    this.burstSparks();

    this.seal().nativeElement.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)' },
        { transform: 'translate(-50%,-50%) scale(.86)', offset: 0.28 },
        { transform: 'translate(-50%,-50%) scale(1.45) rotate(16deg)', opacity: 0 },
      ],
      { duration: 560, easing: 'ease-out', fill: 'forwards' },
    );
    await sleep(260);

    this.flap().nativeElement.animate(
      [
        { transform: 'rotateX(0deg)', zIndex: 6, offset: 0 },
        { zIndex: 6, offset: 0.45 },
        { zIndex: 2, offset: 0.4501 },
        { transform: 'rotateX(-189deg)', zIndex: 2, offset: 0.82 },
        { transform: 'rotateX(-180deg)', zIndex: 2, offset: 1 },
      ],
      { duration: 1150, easing: EASE.inout, fill: 'forwards' },
    );
    this.aura().nativeElement.animate(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' },
      ],
      { duration: 900, delay: 380, easing: EASE.out, fill: 'forwards' },
    );
    await sleep(640);

    const { height, scale } = this.measure();
    const risen = this.letterTransform(-height * 0.42, scale, -1.2);
    const letter = this.letter().nativeElement;
    letter.animate([{ transform: this.letterTransform(height * 0.045, scale) }, { transform: risen }], { duration: 1000, easing: EASE.out, fill: 'forwards' });
    await sleep(1100);

    const grow = letter.animate([{ transform: risen }, { transform: 'translateY(0) rotate(0) scale(1)' }], { duration: 1250, easing: EASE.soft, fill: 'forwards' });
    [this.back(), this.pocket(), this.flap(), this.shadow()].forEach((part) =>
      part.nativeElement.animate(
        [
          { opacity: 1, translate: '0 0', scale: '1' },
          { opacity: 0, translate: '0 110px', scale: '.93' },
        ],
        { duration: 850, easing: 'cubic-bezier(.45,0,.7,.2)', fill: 'forwards' },
      ),
    );
    this.aura().nativeElement.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-out', fill: 'forwards' });

    await sleep(340);
    this.cover().nativeElement.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-out', fill: 'forwards' });
    this.formSide().nativeElement.animate(
      [
        { opacity: 0, transform: 'translateY(18px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 750, easing: EASE.out, fill: 'backwards' },
    );
    await sleep(700);
    this.sweepSheen();
    await grow.finished;
    if (!this.isDestroyed) this.settle();
  }

  private start(): void {
    pointSvgReferencesToThisPage(this.host.nativeElement);
    if (this.phase() === 'done') return; // no opening to play
    this.placeLetterInsideEnvelope();
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('keydown', this.onKeyDown);
    this.card().nativeElement.addEventListener('pointermove', this.moveVelvetLight);
    this.envelope().nativeElement.animate(
      [
        { opacity: 0, transform: 'translateY(60px) scale(.9) rotate(-2deg)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 1300, easing: EASE.out },
    );
    this.hint().nativeElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 900, fill: 'backwards' });
    this.autoOpenTimer = setTimeout(() => void this.open(), AUTO_OPEN_MS);
    this.frameId = requestAnimationFrame((now) => this.floatEnvelope(now));
  }

  private stop(): void {
    this.isDestroyed = true;
    this.removeListeners();
  }

  private removeListeners(): void {
    clearTimeout(this.autoOpenTimer);
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('keydown', this.onKeyDown);
  }

  /** The light on the velvet follows the pointer. */
  private readonly moveVelvetLight = (event: PointerEvent) => {
    const card = this.card().nativeElement;
    const box = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${((event.clientX - box.left) / box.width) * 100}%`);
    card.style.setProperty('--my', `${((event.clientY - box.top) / box.height) * 100}%`);
  };

  private floatEnvelope(now: number): void {
    const seconds = (now - this.startedAt) / 1000;
    const isClosed = this.phase() === 'closed';
    this.floatAmount += ((isClosed ? 1 : 0) - this.floatAmount) * 0.06;
    this.currentX += (this.targetX - this.currentX) * 0.08;
    this.currentY += (this.targetY - this.currentY) * 0.08;
    const tilt = this.tiltBox().nativeElement;
    tilt.style.transform = `perspective(1400px) translate3d(0,${Math.sin(seconds * 1.5) * 6 * this.floatAmount}px,0) rotateX(${-this.currentY}deg) rotateY(${this.currentX}deg)`;
    const isResting = !isClosed && this.floatAmount < 0.002 && Math.abs(this.currentX) < 0.01 && Math.abs(this.currentY) < 0.01;
    if (isResting || this.isDestroyed) {
      tilt.style.transform = 'none';
      return;
    }
    this.frameId = requestAnimationFrame((time) => this.floatEnvelope(time));
  }

  private measure(): { height: number; scale: number } {
    const envelope = this.envelope().nativeElement;
    const letter = this.letter().nativeElement;
    const scale = Math.min((0.82 * envelope.offsetWidth) / letter.offsetWidth, (0.74 * envelope.offsetHeight) / letter.offsetHeight);
    return { height: envelope.offsetHeight, scale };
  }

  private letterTransform(y: number, scale: number, rotate = 0): string {
    return `translateY(${y}px) rotate(${rotate}deg) scale(${scale})`;
  }

  /** At the start the letter is small and sits inside the envelope. */
  private placeLetterInsideEnvelope(): void {
    if (this.phase() !== 'closed') return;
    const { height, scale } = this.measure();
    this.letter().nativeElement.style.transform = this.letterTransform(height * 0.045, scale);
  }

  private burstSparks(): void {
    const box = this.seal().nativeElement.getBoundingClientRect();
    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;
    for (let index = 0; index < SPARK_COUNT; index++) {
      const spark = document.createElement('i');
      const size = 2 + Math.random() * 4.5;
      spark.className = 'spark';
      spark.style.cssText = `left:${centerX}px;top:${centerY}px;width:${size}px;height:${size}px`;
      this.fx().nativeElement.appendChild(spark);
      const angle = Math.random() * Math.PI * 2;
      const distance = 50 + Math.random() * 150;
      const moveX = Math.cos(angle) * distance;
      const moveY = Math.sin(angle) * distance + 46;
      spark
        .animate(
          [
            { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
            { transform: `translate(calc(-50% + ${moveX}px),calc(-50% + ${moveY}px)) scale(0)`, opacity: 0 },
          ],
          { duration: 700 + Math.random() * 700, easing: 'cubic-bezier(.15,.75,.3,1)' },
        )
        .addEventListener('finish', () => spark.remove());
    }
  }

  private sweepSheen(): void {
    const band = document.createElement('i');
    band.style.cssText =
      'position:absolute;top:-10%;bottom:-10%;width:40%;left:-60%;transform:skewX(-18deg);background:linear-gradient(90deg,transparent,rgba(250,245,238,.18),transparent)';
    this.sheen().nativeElement.appendChild(band);
    band.animate([{ left: '-60%' }, { left: '130%' }], { duration: 1100, easing: 'cubic-bezier(.45,0,.2,1)' }).addEventListener('finish', () => band.remove());
  }

  /** The opening is over: drop the animations, and the form works. */
  private settle(): void {
    [this.letter(), this.envelope(), this.formSide(), this.cover()].forEach((part) => part.nativeElement.getAnimations().forEach((animation) => animation.cancel()));
    this.letter().nativeElement.style.transform = '';
    this.tiltBox().nativeElement.style.transform = 'none';
    this.phase.set('done');
    this.card().nativeElement.removeEventListener('pointermove', this.moveVelvetLight);
    this.removeListeners();
  }

  private rememberIntroWasSeen(): void {
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // Storage is blocked: the opening may play again next time, which is harmless.
    }
  }
}
