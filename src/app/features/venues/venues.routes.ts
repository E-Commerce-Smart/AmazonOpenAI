// Owner: Sara Aldoulat — the URLs of the "Venues marketplace" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const VENUES_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Venues Listing', loadComponent: () => import('./pages/venues-listing/venues-listing.page').then((m) => m.VenuesListingPage) },
  { path: ':id/book', title: 'Venue Booking', canActivate: [authGuard], loadComponent: () => import('./pages/venue-booking/venue-booking.page').then((m) => m.VenueBookingPage) },
  { path: ':id', title: 'Venue Details', loadComponent: () => import('./pages/venue-details/venue-details.page').then((m) => m.VenueDetailsPage) },
];
