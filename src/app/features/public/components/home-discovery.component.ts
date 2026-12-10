import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Category } from '@data/models/category.model';

@Component({
  selector: 'app-home-discovery',
  imports: [RouterLink],
  template: `
    <section class="marketplace" aria-labelledby="browse-title">
      <div class="section-head">
        <div class="heading-copy">
          <p class="eyebrow">EXPLORE WITH CONFIDENCE</p>
          <h2 id="browse-title">Find every piece for your event</h2>
          <p class="section-intro">Discover the spaces, people and equipment that make your plans come together.</p>
        </div>
        <a class="text-link" routerLink="/companies">Find trusted suppliers <span aria-hidden="true">↗</span></a>
      </div>
      <nav class="market-grid" aria-label="Marketplace categories">
        <a class="market-card" routerLink="/products">
          <span class="card-top"><span class="tile-icon equipment-icon" aria-hidden="true">▤</span><span class="card-number">01</span><span class="tile-arrow" aria-hidden="true">↗</span></span>
          <strong>Equipment</strong><small>Shop or rent event essentials.</small>
        </a>
        <a class="market-card" routerLink="/venues">
          <span class="card-top"><span class="tile-icon venue-icon" aria-hidden="true">⌂</span><span class="card-number">02</span><span class="tile-arrow" aria-hidden="true">↗</span></span>
          <strong>Venues</strong><small>Find a space that fits your gathering.</small>
        </a>
        <a class="market-card" routerLink="/services">
          <span class="card-top"><span class="tile-icon service-icon" aria-hidden="true">✳</span><span class="card-number">03</span><span class="tile-arrow" aria-hidden="true">↗</span></span>
          <strong>Services</strong><small>Book trusted event professionals.</small>
        </a>
        <a class="market-card" routerLink="/catering">
          <span class="card-top"><span class="tile-icon catering-icon" aria-hidden="true">◉</span><span class="card-number">04</span><span class="tile-arrow" aria-hidden="true">↗</span></span>
          <strong>Catering</strong><small>Explore menus and local caterers.</small>
        </a>
      </nav>
      @if (categories().length) {
        <nav class="chips" aria-label="Popular equipment categories">
          <span class="chips-label">Popular equipment</span>
          @for (category of categories(); track category.id) {
            <a routerLink="/products" [queryParams]="{ category: category.id }">{{ category.name }}</a>
          }
        </nav>
      }
    </section>

    <section class="journey" aria-labelledby="journey-title">
      <div class="journey-heading">
        <div>
          <p class="eyebrow">A CLEARER WAY TO PLAN</p>
          <h2 id="journey-title">From first idea to event day</h2>
        </div>
        <p>Everything you need to make confident choices, gathered in one place.</p>
      </div>
      <div class="steps">
        <a class="step" routerLink="/products">
          <span class="step-top"><span class="step-number">01</span><span aria-hidden="true">↗</span></span>
          <span class="step-title">Explore your options</span>
          <span class="step-copy">Compare event equipment from local suppliers, with choices to buy or rent.</span>
          <span class="step-link">Browse equipment <span aria-hidden="true">→</span></span>
        </a>
        <a class="step" routerLink="/venues">
          <span class="step-top"><span class="step-number">02</span><span aria-hidden="true">↗</span></span>
          <span class="step-title">Choose your setting</span>
          <span class="step-copy">Discover venues, services and catering that suit your gathering.</span>
          <span class="step-link">Explore venues <span aria-hidden="true">→</span></span>
        </a>
        <a class="step" routerLink="/events/create">
          <span class="step-top"><span class="step-number">03</span><span aria-hidden="true">↗</span></span>
          <span class="step-title">Bring the details together</span>
          <span class="step-copy">Turn your ideas into a plan and keep your event moving forward.</span>
          <span class="step-link">Start planning <span aria-hidden="true">→</span></span>
        </a>
      </div>
    </section>
  `,
  styles: [`
    :host { display:block; color:#241B24; --ink:#241B24; --muted:#7A5E6B; --paper:#FAF5EE; --line:#D8C5CF; --brand:#60344E; --gold:#F4BE82; }
    :is(h2,p) { margin:0; } section { margin:clamp(2.5rem,5vw,4.5rem) clamp(1rem,4.1vw,4rem); }
    .section-head,.journey-heading { display:flex; align-items:end; justify-content:space-between; gap:1rem 2rem; margin-block-end:1.35rem; }
    .heading-copy { display:grid; gap:.45rem; max-inline-size:54rem; }
    h2 { max-inline-size:22ch; font:500 clamp(1.9rem,3.5vw,3.15rem)/1.08 Georgia,'Times New Roman',serif; letter-spacing:-.045em; text-wrap:balance; }
    .eyebrow { color:#A56D39; font-size:.74rem; font-weight:750; letter-spacing:.15em; text-transform:uppercase; }
    .section-intro,.journey-heading>p { max-inline-size:36rem; color:var(--muted); line-height:1.65; }
    .text-link { align-self:center; color:var(--brand); font-weight:750; white-space:nowrap; text-underline-offset:.24em; }
    .market-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.9rem; }
    .market-card { position:relative; display:grid; align-content:start; gap:.55rem; min-block-size:10rem; padding:1.15rem; overflow:hidden; border:1px solid var(--line); border-radius:1.05rem; color:var(--ink); background:linear-gradient(145deg,#fffdfa,#F1E8DE70); text-decoration:none; transition:transform .25s,border-color .25s,box-shadow .25s; }
    .market-card:hover { transform:translateY(-4px); border-color:#C9A7B7; box-shadow:0 .8rem 1.8rem #60344e12; }
    .card-top { display:flex; align-items:center; gap:.65rem; margin-block-end:.55rem; }
    .tile-icon { display:grid; place-items:center; inline-size:2.7rem; block-size:2.7rem; border-radius:50%; color:var(--brand); font-size:1.2rem; }
    .equipment-icon { background:#C9A7B766; } .venue-icon { background:#F4BE8266; } .service-icon { background:#D8C5CF88; } .catering-icon { background:#F1E8DE; }
    .card-number { color:#987589; font-size:.7rem; font-weight:750; letter-spacing:.12em; }
    .tile-arrow { margin-inline-start:auto; color:var(--brand); font-size:1.1rem; transition:transform .2s; }
    .market-card:hover .tile-arrow { transform:translate(3px,-3px); }
    .market-card strong { font-size:1.15rem; } .market-card small { max-inline-size:25ch; color:var(--muted); font-size:.9rem; line-height:1.45; }
    .chips { display:flex; align-items:center; flex-wrap:wrap; gap:.55rem; margin-block-start:1rem; }
    .chips-label { margin-inline-end:.2rem; color:var(--muted); font-size:.83rem; font-weight:700; }
    .chips a { padding:.4rem .8rem; border:1px solid var(--line); border-radius:3rem; color:var(--brand); background:#fffdfa; font-size:.83rem; text-decoration:none; transition:background .2s,border-color .2s; }
    .chips a:hover { border-color:#C9A7B7; background:#F1E8DE; }
    .journey { padding:clamp(1.4rem,3.6vw,3rem); border:1px solid #D8C5CF; border-radius:1.35rem; background:linear-gradient(135deg,#F1E8DE 0%,#FAF5EE 68%,#fffdfa 100%); }
    .journey-heading { align-items:end; margin-block-end:1.5rem; } .journey-heading>div { display:grid; gap:.45rem; }
    .steps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.85rem; }
    .step { display:grid; align-content:start; gap:.7rem; min-block-size:14.5rem; padding:1.2rem; border:1px solid #D8C5CF; border-radius:1rem; color:var(--ink); background:#fffdfa; text-decoration:none; box-shadow:0 .35rem 1.2rem #241b2409; transition:transform .25s,border-color .25s,box-shadow .25s; }
    .step:hover { transform:translateY(-4px); border-color:#C9A7B7; box-shadow:0 .9rem 1.8rem #60344e13; }
    .step-top { display:flex; justify-content:space-between; color:#A56D39; font-size:.9rem; font-weight:800; }
    .step-number { display:grid; place-items:center; inline-size:2.45rem; block-size:2.45rem; border-radius:50%; color:var(--brand); background:#F1E8DE; }
    .step-title { font-size:1.08rem; font-weight:800; } .step-copy { color:var(--muted); font-size:.9rem; line-height:1.55; }
    .step-link { display:flex; align-items:center; gap:.45rem; margin-block-start:auto; color:var(--brand); font-size:.86rem; font-weight:750; }
    @supports (animation-timeline:view()) { .market-card,.step { animation:soft-entry linear both; animation-timeline:view(); animation-range:entry 0% entry 35%; } @keyframes soft-entry { from { opacity:.45; translate:0 1rem; } to { opacity:1; translate:0 0; } } }
    @media(max-width:60rem) { .market-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
    @media(max-width:48rem) { .section-head,.journey-heading { align-items:flex-start; flex-direction:column; } .text-link { align-self:flex-start; } .journey-heading>p { max-inline-size:34rem; } }
    @media(max-width:38rem) { section { margin-inline:1rem; } .market-grid,.steps { grid-template-columns:1fr; } .market-card { min-block-size:8rem; } .step { min-block-size:unset; } }
    @media(prefers-reduced-motion:reduce) { *,*::before,*::after { animation:none!important; transition:none!important; scroll-behavior:auto!important; } }
    :host-context([dir='rtl']) h2 { letter-spacing:normal; }
  `],
})
export class HomeDiscoveryComponent {
  readonly categories = input<Category[]>([]);
}
