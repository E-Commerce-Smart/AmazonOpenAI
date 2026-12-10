// OWNER: Wadea (wadea) — sidebar shell for /seller (company dashboard), /provider (service-provider dashboard) and /admin. Menu comes from nav.generated.ts.
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ADMIN_NAV, PROVIDER_NAV, SELLER_NAV } from './nav.generated';

/** What the sidebar shows for each area (app.routes.ts sets data: { area }). */
const AREAS = {
  seller: { title: 'Company dashboard', menu: SELLER_NAV },
  provider: { title: 'Provider dashboard', menu: PROVIDER_NAV },
  admin: { title: 'Admin', menu: ADMIN_NAV },
};

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside>
        <a class="back" routerLink="/">← Smart Event Platform</a>
        <h2>{{ area.title }}</h2>
        <nav>
          @for (item of menu; track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">{{ item.label }}</a>
          }
        </nav>
      </aside>
      <main><router-outlet /></main>
    </div>
  `,
  styles: `
    .shell { display: grid; grid-template-columns: 16.5rem 1fr; min-height: 100vh; background: var(--c-bg); }
    /* The sidebar is Dark Plum with ivory links; the active link is Deep Mauve with a Champagne edge. */
    aside { background: linear-gradient(180deg, #241b24 0%, #2f2030 100%); color: #faf5ee; border-inline-end: 3px solid var(--c-gold); padding: 1.25rem 1rem; }
    .back { color: #c9a7b7; text-decoration: none; font-size: .85rem; }
    .back:hover { color: var(--c-gold); }
    h2 { margin: 1rem 0 .85rem; font-size: 1.15rem; color: var(--c-gold); }
    nav { display: grid; gap: .2rem; }
    nav a { padding: .55rem .75rem; border-radius: .6rem; border-inline-start: 3px solid transparent; color: #faf5ee; text-decoration: none; font-weight: 500; transition: background-color var(--speed) var(--ease); }
    nav a:hover { background: #3a2a38; }
    nav a.active { background: #60344e; border-inline-start-color: var(--c-gold); color: #fff; font-weight: 700; }
    main { padding: 1.5rem; min-width: 0; }
  `,
})
export class DashboardLayout {
  private readonly areaKey: keyof typeof AREAS = inject(ActivatedRoute).snapshot.data['area'] ?? 'seller';
  protected readonly area = AREAS[this.areaKey];
  protected readonly menu = this.area.menu;
}
