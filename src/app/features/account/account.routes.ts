// Owner: Alaa — the URLs of the "My account" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const ACCOUNT_ROUTES: Routes = [
  { path: 'addresses', title: 'My Addresses', canActivate: [authGuard], loadComponent: () => import('./pages/my-addresses/my-addresses.page').then((m) => m.MyAddressesPage) },
  { path: 'profile', title: 'My Profile', canActivate: [authGuard], loadComponent: () => import('./pages/my-profile/my-profile.page').then((m) => m.MyProfilePage) },
  { path: 'reviews', title: 'My Reviews', canActivate: [authGuard], loadComponent: () => import('./pages/my-reviews/my-reviews.page').then((m) => m.MyReviewsPage) },
];
