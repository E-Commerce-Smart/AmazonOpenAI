// Owner: Wadea — the URLs of the "My dashboard (customer overview)" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const DASHBOARD_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'My Dashboard', canActivate: [authGuard], loadComponent: () => import('./pages/my-dashboard/my-dashboard.page').then((m) => m.MyDashboardPage) },
];
