// OWNER: Wadea (wadea) — sidebar shell for /seller (company dashboard) and /admin. Menu comes from nav.generated.ts.
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ADMIN_NAV, SELLER_NAV } from './nav.generated';

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside>
        <a class="back" routerLink="/">← Smart Event Platform</a>
        <h2>{{ isAdmin ? 'Admin' : 'Company dashboard' }}</h2>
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
    .shell { display: grid; grid-template-columns: 16rem 1fr; min-height: 100vh; }
    aside { background: var(--c-surface); border-inline-end: 1px solid var(--c-border); padding: 1rem; }
    .back { color: var(--c-muted); text-decoration: none; font-size: .85rem; }
    h2 { margin: .75rem 0; font-size: 1rem; }
    nav { display: grid; gap: .15rem; }
    nav a { padding: .4rem .6rem; border-radius: .4rem; color: var(--c-text); text-decoration: none; }
    nav a.active { background: var(--c-accent); color: #fff; }
    main { padding: 1.25rem; }
  `,
})
export class DashboardLayout {
  // app.routes.ts sets data: { area: 'seller' } or { area: 'admin' }
  private readonly area = inject(ActivatedRoute).snapshot.data['area'];
  protected readonly isAdmin = this.area === 'admin';
  protected readonly menu = this.isAdmin ? ADMIN_NAV : SELLER_NAV;
}
