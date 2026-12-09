// Feature-local component of "Login & register" (Eyad). The picture side of the login and register pages:
// the photo of the home page, slowly moving, with twinkling lights and a short text. It is only decoration.
import { Component, input } from '@angular/core';

/** The same photo the home page uses, so the login feels like part of the site. */
const PHOTO_URL = 'home/olive-grove-reception.webp';

@Component({
  selector: 'app-auth-showcase',
  template: `
    <aside class="showcase">
      <img class="photo" [src]="photoUrl" alt="" />
      <span class="shade" aria-hidden="true"></span>
      <span class="light one" aria-hidden="true"></span>
      <span class="light two" aria-hidden="true"></span>
      <span class="light three" aria-hidden="true"></span>
      <span class="light four" aria-hidden="true"></span>
      <span class="light five" aria-hidden="true"></span>

      <div class="content">
        <p class="brand">Smart Event Platform</p>
        <h2>{{ heading() }}</h2>
        <p class="text">{{ text() }}</p>
        <ul class="chips">
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18" /><path d="M5 21V8l7-5 7 5v13" /><path d="M9 21v-6h6v6" /></svg>
            Venues &amp; catering
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 7.3 12 3 3.5 7.3 12 11.5z" /><path d="M3.5 7.3v9.4L12 21l8.5-4.3V7.3" /><path d="M12 11.5V21" /></svg>
            Equipment rental
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 3v4M21 5h-4" /></svg>
            AI event planner
          </li>
        </ul>
      </div>
    </aside>
  `,
  styles: `
    :host { display: block; min-inline-size: 0; }
    .showcase { position: relative; isolation: isolate; display: flex; align-items: flex-end; block-size: 100%; min-block-size: 11rem; overflow: hidden; color: #fff; background: #1b1620; }
    .photo { position: absolute; inset: 0; z-index: -2; inline-size: 100%; block-size: 100%; object-fit: cover; animation: drift 28s ease-in-out infinite alternate; }
    /* Dark at the bottom so the white text is easy to read, a little plum on top to match the site's brand colour. */
    .shade { position: absolute; inset: 0; z-index: -1; background: linear-gradient(to top, rgb(28 14 24 / 0.92) 8%, rgb(28 14 24 / 0.4) 55%, rgb(96 52 78 / 0.35)); }
    .light { position: absolute; inline-size: 0.45rem; block-size: 0.45rem; border-radius: 50%; background: #ffd98a; box-shadow: 0 0 12px 4px rgb(255 200 110 / 0.7); animation: twinkle 3.2s ease-in-out infinite; }
    .one { inset-block-start: 12%; inset-inline-start: 18%; }
    .two { inset-block-start: 22%; inset-inline-start: 62%; animation-delay: 0.8s; }
    .three { inset-block-start: 9%; inset-inline-start: 84%; animation-delay: 1.6s; }
    .four { inset-block-start: 34%; inset-inline-start: 38%; animation-delay: 2.2s; }
    .five { inset-block-start: 30%; inset-inline-start: 86%; animation-delay: 0.4s; }
    .content { display: grid; gap: 0.9rem; padding: clamp(1.25rem, 3vw, 2.5rem); animation: rise 0.9s var(--ease) backwards; }
    .brand { margin: 0; font-size: 0.8rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #f4be82; }
    h2 { margin: 0; font-size: clamp(1.4rem, 2.6vw, 2rem); line-height: 1.2; }
    .text { margin: 0; max-inline-size: 26rem; color: rgb(255 255 255 / 0.85); line-height: 1.5; }
    .chips { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.25rem 0 0; padding: 0; list-style: none; }
    .chips li { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.45rem 0.9rem; font-size: 0.85rem; border-radius: 999px; background: rgb(255 255 255 / 0.14); border: 1px solid rgb(255 255 255 / 0.28); backdrop-filter: blur(8px); animation: float 6s ease-in-out infinite; }
    .chips li:nth-child(2) { animation-delay: 1.2s; }
    .chips li:nth-child(3) { animation-delay: 2.4s; }
    svg { inline-size: 1rem; block-size: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    @keyframes drift { from { transform: scale(1.04) translate(0, 0); } to { transform: scale(1.16) translate(-2%, -2%); } }
    @keyframes twinkle { 0%, 100% { opacity: 0.2; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.25); } }
    @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
    @keyframes rise { from { opacity: 0; transform: translateY(18px); } }
    /* On a phone the picture is only a short banner above the form. */
    @media (max-width: 52rem) {
      .showcase { min-block-size: 9rem; }
      .text, .chips, .light { display: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .photo, .light, .chips li, .content { animation: none; }
    }
  `,
})
export class AuthShowcaseComponent {
  protected readonly photoUrl = PHOTO_URL;

  readonly heading = input('Plan events people remember');
  readonly text = input('Rent equipment, book venues and catering, and let AI plan the details.');
}
