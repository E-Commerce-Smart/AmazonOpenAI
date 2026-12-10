// Owner: Wadea — the URLs of the "Service provider dashboard (venues, catering, services)" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';

export const PROVIDER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Provider Home', loadComponent: () => import('./pages/provider-home/provider-home.page').then((m) => m.ProviderHomePage) },
];
