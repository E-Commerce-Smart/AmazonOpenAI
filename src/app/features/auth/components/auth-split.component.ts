// Feature-local component of "Login & register" (Eyad). The VELORA split card: a photo with the tagline on the left,
// the form (projected content) on the right, and the Log in / Sign up tabs above the form.
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-auth-split',
  imports: [RouterLink],
  template: `
    <div class="split">
      <aside class="photo">
        <div class="photo-copy">
          <span class="brand">VELO<span>R</span>A</span>
          <p class="tagline">Exceptional events.<br /><em>Effortless planning.</em></p>
          <p class="sub">Save favorites, track rentals and bookings, and plan every occasion in one place.</p>
        </div>
      </aside>
      <div class="form-side">
        <nav class="tabs" aria-label="Log in or sign up">
          <a routerLink="/auth/login" [class.on]="mode() === 'login'" [attr.aria-current]="mode() === 'login' ? 'page' : null">Log in</a>
          <a routerLink="/auth/register" [class.on]="mode() === 'register'" [attr.aria-current]="mode() === 'register' ? 'page' : null">Sign up</a>
        </nav>
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-block: 1.5rem 3rem;
      --v-bg: var(--c-surface);
      --v-cream: var(--c-heading);
      --v-muted: var(--c-muted);
      --v-gold: var(--c-accent);
      --v-field: var(--c-bg);
      --v-line: var(--c-border);
      --v-gold-line: var(--c-border);
      --v-grad: var(--c-accent);
      --serif: var(--font-heading);
    }
    .split { display: grid; grid-template-columns: 1.08fr 1fr; inline-size: min(100%, 72.5rem); min-block-size: 43.75rem; margin-inline: auto; overflow: hidden; border: 1px solid var(--c-border); border-radius: var(--radius-xl); background: var(--c-surface); box-shadow: 0 24px 60px rgb(36 27 36 / .14); }
    .photo { position: relative; display: flex; align-items: flex-end; padding: 3rem; color: #fff; background: linear-gradient(180deg, rgb(36 27 36 / 0) 45%, rgb(36 27 36 / .86)), #241b24 url('/home/olive-grove-reception.webp') center / cover no-repeat; }
    .photo-copy { max-inline-size: 25rem; }
    .brand { display: block; margin-block-end: .6rem; font: 400 2.2rem var(--font-heading); letter-spacing: .02em; }
    .brand span { color: var(--c-gold); }
    .tagline { margin: 0 0 1rem; font: 400 2rem/1.2 var(--font-heading); }
    .tagline em { color: var(--c-gold); }
    .sub { margin: 0; color: #e8dce3; line-height: 1.6; }
    .form-side { display: flex; flex-direction: column; justify-content: center; padding: 2.75rem 3.6rem; }
    .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: .3rem; margin-block-end: 1.75rem; padding: .3rem; border-radius: var(--radius-lg); background: var(--c-surface-2); }
    .tabs a { padding: .8rem; border-radius: var(--radius); color: var(--c-muted); font-weight: 800; text-align: center; text-decoration: none; }
    .tabs a.on { background: var(--c-surface); color: var(--c-heading); box-shadow: 0 1px 3px rgb(36 27 36 / .1); }
    @media (max-width: 58rem) { .split { grid-template-columns: 1fr; } .photo { min-block-size: 14rem; padding: 1.75rem; } .tagline { font-size: var(--fs-xl); } .sub { display: none; } .form-side { padding: 1.75rem 1.5rem; } }
  `,
})
export class AuthSplitComponent {
  readonly mode = input<'login' | 'register'>('login');
}
