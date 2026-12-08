// Owner: Sara Aldoulat — the URLs of the "My bookings" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const BOOKINGS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'My Bookings', canActivate: [authGuard], loadComponent: () => import('./pages/my-bookings/my-bookings.page').then((m) => m.MyBookingsPage) },
];
