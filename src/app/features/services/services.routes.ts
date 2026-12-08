// Owner: Sara Aldoulat — the URLs of the "Services marketplace" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const SERVICES_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Services Listing', loadComponent: () => import('./pages/services-listing/services-listing.page').then((m) => m.ServicesListingPage) },
  { path: ':id/book', title: 'Service Booking', canActivate: [authGuard], loadComponent: () => import('./pages/service-booking/service-booking.page').then((m) => m.ServiceBookingPage) },
  { path: ':id', title: 'Service Details', loadComponent: () => import('./pages/service-details/service-details.page').then((m) => m.ServiceDetailsPage) },
];
