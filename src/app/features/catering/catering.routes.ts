// Owner: Sara Aldoulat — the URLs of the "Catering marketplace" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const CATERING_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Catering Listing', loadComponent: () => import('./pages/catering-listing/catering-listing.page').then((m) => m.CateringListingPage) },
  { path: ':id/book', title: 'Catering Booking', canActivate: [authGuard], loadComponent: () => import('./pages/catering-booking/catering-booking.page').then((m) => m.CateringBookingPage) },
  { path: ':id', title: 'Catering Details', loadComponent: () => import('./pages/catering-details/catering-details.page').then((m) => m.CateringDetailsPage) },
];
