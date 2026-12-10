import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataStateComponent } from '@shared/ui';
import { Company } from '@data/models/company.model';

@Component({
  selector: 'app-featured-companies',
  imports: [RouterLink, DataStateComponent],
  template: `
    <section aria-labelledby="suppliers-title">
      <div class="section-head">
        <div class="heading-copy">
          <p class="eyebrow">TRUSTED EVENT PARTNERS</p>
          <h2 id="suppliers-title">Featured companies</h2>
          <p class="intro">Meet local teams ready to help bring your event together.</p>
        </div>
        <a class="browse-link" routerLink="/companies">Browse all companies <span aria-hidden="true">↗</span></a>
      </div>
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!companies().length" emptyTitle="No companies to feature yet" (retry)="retry.emit()">
        <div class="company-grid">
          @for (company of companies(); track company.id) {
            <article class="company-card">
              <div class="card-top">
                <span class="company-logo">
                  @if (company.logoUrl) {
                    <img [src]="company.logoUrl" [alt]="company.name + ' logo'" loading="lazy" />
                  } @else {
                    <span aria-hidden="true">{{ company.name.slice(0, 2).toUpperCase() }}</span>
                  }
                </span>
                <span class="rating" [attr.aria-label]="'Rating ' + company.rating.average + ' out of 5'">★ {{ company.rating.average }}</span>
              </div>
              <div class="company-info">
                <h3><a [routerLink]="['/companies', company.id]">{{ company.name }}</a></h3>
                <p><span aria-hidden="true">⌖</span> {{ company.location.city }} <span class="separator">·</span> Event supplier</p>
              </div>
              <a class="profile-link" [routerLink]="['/companies', company.id]">View company profile <span aria-hidden="true">↗</span></a>
            </article>
          }
        </div>
      </app-data-state>
    </section>
  `,
  styles: [`
    :host { display:block; color:#241B24; --ink:#241B24; --muted:#7A5E6B; --paper:#FAF5EE; --line:#D8C5CF; --brand:#60344E; --gold:#F4BE82; }
    :is(h2,h3,p) { margin:0; } section { margin:clamp(2.5rem,5vw,4.5rem) clamp(1rem,4.1vw,4rem); }
    .section-head { display:flex; align-items:end; justify-content:space-between; flex-wrap:wrap; gap:.8rem 1.2rem; margin-block-end:1.25rem; }
    .heading-copy { display:grid; gap:.45rem; }
    h2 { max-inline-size:22ch; font:500 clamp(1.9rem,3.5vw,3.15rem)/1.08 Georgia,'Times New Roman',serif; letter-spacing:-.045em; text-wrap:balance; }
    .eyebrow { color:#A56D39; font-size:.74rem; font-weight:750; letter-spacing:.15em; text-transform:uppercase; }
    .intro { color:var(--muted); line-height:1.6; }
    .browse-link { align-self:center; color:var(--brand); font-weight:750; text-underline-offset:.24em; white-space:nowrap; }
    .company-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:1rem; }
    .company-card { position:relative; display:flex; min-inline-size:0; min-block-size:15rem; flex-direction:column; padding:1.25rem; overflow:hidden; border:1px solid var(--line); border-radius:1.15rem; background:linear-gradient(145deg,#fffdfa,#F1E8DE66); box-shadow:0 .35rem 1.2rem #241b2408; transition:transform .25s,border-color .25s,box-shadow .25s; }
    .company-card::after { position:absolute; inset-block-start:-2.7rem; inset-inline-end:-2.2rem; inline-size:8rem; block-size:8rem; border-radius:50%; background:#F4BE8230; content:''; pointer-events:none; }
    .company-card:hover { transform:translateY(-4px); border-color:#C9A7B7; box-shadow:0 1rem 2rem #60344e12; }
    .card-top { position:relative; z-index:1; display:flex; align-items:center; justify-content:space-between; margin-block-end:1rem; }
    .company-logo { display:grid; place-items:center; inline-size:3.6rem; block-size:3.6rem; overflow:hidden; border:1px solid #D8C5CF; border-radius:1rem; color:var(--brand); background:#F1E8DE; font-weight:800; letter-spacing:.04em; }
    .company-logo img { display:block; inline-size:100%; block-size:100%; object-fit:cover; }
    .rating { padding:.38rem .62rem; border:1px solid #F4BE8266; border-radius:3rem; color:#8B5529; background:#F4BE8226; font-size:.82rem; font-weight:750; white-space:nowrap; }
    .company-info { margin-block-end:1.25rem; }
    h3 { overflow-wrap:anywhere; font-size:1.2rem; line-height:1.3; }
    h3 a { color:var(--ink); text-decoration:none; text-underline-offset:.2em; }
    h3 a:hover { color:var(--brand); text-decoration:underline; }
    .company-info p { display:flex; align-items:center; gap:.35rem; margin-block-start:.5rem; color:var(--muted); font-size:.88rem; }
    .separator { color:#C9A7B7; }
    .profile-link { display:flex; align-items:center; justify-content:space-between; gap:.6rem; min-block-size:2.8rem; margin-block-start:auto; padding:.65rem .85rem; border-radius:.7rem; color:#FAF5EE; background:var(--brand); font-size:.9rem; font-weight:750; text-decoration:none; transition:background .2s,transform .2s; }
    .profile-link:hover { background:#4E293F; }
    @supports (animation-timeline:view()) { .company-card { animation:soft-entry linear both; animation-timeline:view(); animation-range:entry 0% entry 35%; } @keyframes soft-entry { from { opacity:.45; translate:0 1rem; } to { opacity:1; translate:0 0; } } }
    @media(max-width:64rem) { .company-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
    @media(max-width:40rem) { section { margin-inline:1rem; } .section-head { align-items:flex-start; flex-direction:column; } .browse-link { align-self:flex-start; } .company-grid { grid-template-columns:1fr; } .company-card { min-block-size:13rem; } }
    @media(prefers-reduced-motion:reduce) { *,*::before,*::after { animation:none!important; transition:none!important; } }
    :host-context([dir='rtl']) h2 { letter-spacing:normal; }
  `],
})
export class FeaturedCompaniesComponent {
  readonly companies = input<Company[]>([]);
  readonly loading = input(false);
  readonly error = input('');
  readonly retry = output<void>();
}
