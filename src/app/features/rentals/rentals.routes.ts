// Owner: Wadea — the URLs of the "Rental management" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const RENTALS_ROUTES: Routes = [
  { path: 'checkout', title: 'Rental Checkout', canActivate: [authGuard], loadComponent: () => import('./pages/rental-checkout/rental-checkout.page').then((m) => m.RentalCheckoutPage) },
  { path: '', pathMatch: 'full', title: 'My Rentals', canActivate: [authGuard], loadComponent: () => import('./pages/my-rentals/my-rentals.page').then((m) => m.MyRentalsPage) },
  { path: 'details/:productId', title: 'Rental Details', canActivate: [authGuard], loadComponent: () => import('./pages/rental-details/rental-details.page').then((m) => m.RentalDetailsPage) },
  { path: 'confirmation/:id', title: 'Rental Confirmation', canActivate: [authGuard], loadComponent: () => import('./pages/rental-confirmation/rental-confirmation.page').then((m) => m.RentalConfirmationPage) },
  { path: ':id', title: 'Rental Order Details', canActivate: [authGuard], loadComponent: () => import('./pages/rental-order-details/rental-order-details.page').then((m) => m.RentalOrderDetailsPage) },
];
