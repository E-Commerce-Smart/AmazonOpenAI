// Owner: Raghad — the URLs of the "Admin dashboard" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  { path: 'services-venues', title: 'Manage Services & Venues', loadComponent: () => import('./pages/admin-services-venues/admin-services-venues.page').then((m) => m.AdminServicesVenuesPage) },
  { path: 'orders-rentals', title: 'Manage Orders & Rentals', loadComponent: () => import('./pages/admin-orders-rentals/admin-orders-rentals.page').then((m) => m.AdminOrdersRentalsPage) },
  { path: 'categories', title: 'Manage Categories', loadComponent: () => import('./pages/admin-categories/admin-categories.page').then((m) => m.AdminCategoriesPage) },
  { path: 'products', title: 'Manage Products (Admin)', loadComponent: () => import('./pages/admin-products/admin-products.page').then((m) => m.AdminProductsPage) },
  { path: 'bookings', title: 'Manage Bookings (Admin)', loadComponent: () => import('./pages/admin-bookings/admin-bookings.page').then((m) => m.AdminBookingsPage) },
  { path: 'reports', title: 'Reports & Analytics', loadComponent: () => import('./pages/admin-reports/admin-reports.page').then((m) => m.AdminReportsPage) },
  { path: '', pathMatch: 'full', title: 'Admin Dashboard Home', loadComponent: () => import('./pages/admin-dashboard-home/admin-dashboard-home.page').then((m) => m.AdminDashboardHomePage) },
];
