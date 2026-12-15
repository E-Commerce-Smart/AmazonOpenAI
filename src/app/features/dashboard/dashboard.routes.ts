// The URLs of the "My dashboard (customer overview)" feature.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const DASHBOARD_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'My Dashboard', canActivate: [authGuard], loadComponent: () => import('./pages/my-dashboard/my-dashboard.page').then((m) => m.MyDashboardPage) },
];
