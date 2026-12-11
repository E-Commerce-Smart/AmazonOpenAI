import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home-journey',
  imports: [RouterLink],
  template: `
    <section class="journey" aria-labelledby="journey-title">
      <header class="journey-heading">
        <div>
          <p class="eyebrow">A clearer way to plan</p>
          <h2 id="journey-title">From first idea to event day</h2>
        </div>
        <p class="intro">Everything you need to make confident choices, in one place.</p>
      </header>

      <ol class="steps">
        <li>
          <a class="step" routerLink="/products">
            <span class="marker" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M9 18h6m-5 3h4m-2-20a7 7 0 0 0-4 12.7c.5.4 1 1.1 1 1.8h6c0-.7.5-1.4 1-1.8A7 7 0 0 0 12 1Z"/>
              </svg>
            </span>
            <span class="step-copy">
              <span class="step-number">01</span>
              <strong>Explore your options</strong>
              <span class="description">Browse equipment, venues, services and catering.</span>
            </span>
            <span class="step-arrow" aria-hidden="true">›</span>
          </a>
        </li>
        <li>
          <a class="step" routerLink="/venues">
            <span class="marker" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M4 7h9m4 0h3M4 17h3m4 0h9M13 4v6M7 14v6m4-3a3 3 0 1 0-6 0 3 3 0 0 0 6 0Zm6-10a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z"/>
              </svg>
            </span>
            <span class="step-copy">
              <span class="step-number">02</span>
              <strong>Choose your setting</strong>
              <span class="description">Find the right combination for your event.</span>
            </span>
            <span class="step-arrow" aria-hidden="true">›</span>
          </a>
        </li>
        <li>
          <a class="step" routerLink="/events/new">
            <span class="marker" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <rect x="3" y="5" width="18" height="16" rx="2"/>
                <path d="M7 3v4m10-4v4M3 10h18"/>
              </svg>
            </span>
            <span class="step-copy">
              <span class="step-number">03</span>
              <strong>Bring the details together</strong>
              <span class="description">Plan, customize and keep your event moving forward.</span>
            </span>
            <span class="step-arrow" aria-hidden="true">›</span>
          </a>
        </li>
      </ol>
    </section>
  `,
  styles: [`
    :host {
      display: block;
      --journey-ink: #281f27;
      --journey-muted: #826d76;
      --journey-brand: #60344e;
      --journey-gold: #bd8750;
      --journey-line: #e3d3d1;
    }

    .journey {
      margin-inline: clamp(1rem, 4.1vw, 4rem);
      padding: clamp(1.5rem, 2.8vw, 2.5rem) 0 1.4rem;
      border-block: 1px solid var(--journey-line);
      color: var(--journey-ink);
    }

    p, h2 { margin: 0; }

    .journey-heading {
      display: flex;
      align-items: end;
      justify-content: space-between;
      gap: 1.25rem 2rem;
      margin-block-end: 1.65rem;
    }

    .eyebrow {
      margin-block-end: .3rem;
      color: var(--journey-gold);
      font-size: .64rem;
      font-weight: 800;
      letter-spacing: .17em;
      text-transform: uppercase;
    }

    h2 {
      font: 500 clamp(1.6rem, 2.7vw, 2.5rem)/1.12 Georgia, 'Times New Roman', serif;
      letter-spacing: -.035em;
      text-wrap: balance;
    }

    .intro {
      max-inline-size: 36ch;
      color: var(--journey-muted);
      font-size: .86rem;
      font-style: italic;
      line-height: 1.5;
      text-align: end;
    }

    .steps {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .steps li + li { border-inline-start: 1px solid var(--journey-line); }

    .step {
      display: grid;
      grid-template-columns: clamp(3.2rem, 5vw, 4.25rem) minmax(0, 1fr) auto;
      align-items: center;
      gap: clamp(.75rem, 1.4vw, 1.25rem);
      min-block-size: 6rem;
      padding: .55rem clamp(.8rem, 1.75vw, 1.7rem);
      border-radius: .8rem;
      color: inherit;
      text-decoration: none;
      transition: background-color .2s ease, transform .2s ease;
    }

    .marker {
      display: grid;
      place-items: center;
      inline-size: clamp(3.2rem, 5vw, 4.25rem);
      aspect-ratio: 1;
      border: 1px solid #e9d8c8;
      border-radius: 50%;
      background: linear-gradient(145deg, #fffaf4, #f3e4d5);
      box-shadow: 0 .25rem .7rem #60344e16, inset 0 0 0 .32rem #fffaf4;
      color: var(--journey-brand);
    }

    .marker svg { inline-size: 1.35rem; fill: none; stroke: currentColor; stroke-width: 1.65; stroke-linecap: round; stroke-linejoin: round; }
    .step-copy { display: grid; gap: .18rem; }
    .step-number { color: var(--journey-brand); font-size: .69rem; font-weight: 800; letter-spacing: .08em; }
    .step strong { font-size: .96rem; font-weight: 750; line-height: 1.25; }
    .description { max-inline-size: 33ch; color: var(--journey-muted); font-size: .79rem; line-height: 1.4; }

    .step-arrow {
      display: grid;
      place-items: center;
      inline-size: 1.65rem;
      aspect-ratio: 1;
      border: 1px solid #e4d3ca;
      border-radius: 50%;
      color: var(--journey-brand);
      background: #fffdfa;
      font: 1.5rem/1 Georgia, serif;
      transition: color .2s ease, background-color .2s ease, border-color .2s ease, transform .2s ease;
    }

    .step:hover { background: #fffaf4; }
    .step:hover .step-arrow { transform: translateX(2px); border-color: var(--journey-brand); color: white; background: var(--journey-brand); }
    .step:focus-visible { outline: 2px solid var(--journey-brand); outline-offset: 2px; }
    :host-context([dir='rtl']) .step:hover .step-arrow { transform: translateX(-2px); }

    @media (max-width: 54rem) {
      .steps { grid-template-columns: 1fr; }
      .steps li + li { border-block-start: 1px solid var(--journey-line); border-inline-start: 0; }
      .step { min-block-size: 5.75rem; padding-inline: .25rem; }
    }

    @media (max-width: 38rem) {
      .journey { margin-inline: 1rem; }
      .journey-heading { align-items: start; flex-direction: column; gap: .5rem; }
      .intro { text-align: start; }
      .step { grid-template-columns: 3rem minmax(0, 1fr) auto; gap: .75rem; }
      .marker { inline-size: 3rem; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition: none !important; scroll-behavior: auto !important; }
    }
  `],
})
export class HomeJourneyComponent {}
