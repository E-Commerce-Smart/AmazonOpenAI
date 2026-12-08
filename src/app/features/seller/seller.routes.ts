// Owner: Sara Alrjoub — the URLs of the "Company / seller dashboard" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';

export const SELLER_ROUTES: Routes = [
  { path: 'inventory', title: 'Inventory Management', loadComponent: () => import('./pages/inventory-management/inventory-management.page').then((m) => m.InventoryManagementPage) },
  { path: 'products', title: 'Manage Products', loadComponent: () => import('./pages/manage-products/manage-products.page').then((m) => m.ManageProductsPage) },
  { path: 'services', title: 'Manage Services', loadComponent: () => import('./pages/manage-services/manage-services.page').then((m) => m.ManageServicesPage) },
  { path: 'bookings', title: 'Manage Bookings', loadComponent: () => import('./pages/manage-bookings/manage-bookings.page').then((m) => m.ManageBookingsPage) },
  { path: 'calendar', title: 'Availability Calendar', loadComponent: () => import('./pages/availability-calendar/availability-calendar.page').then((m) => m.AvailabilityCalendarPage) },
  { path: 'rentals', title: 'Manage Rentals', loadComponent: () => import('./pages/manage-rentals/manage-rentals.page').then((m) => m.ManageRentalsPage) },
  { path: 'reports', title: 'Financial Reports', loadComponent: () => import('./pages/financial-reports/financial-reports.page').then((m) => m.FinancialReportsPage) },
  { path: 'profile', title: 'Company Profile Management', loadComponent: () => import('./pages/company-profile-management/company-profile-management.page').then((m) => m.CompanyProfileManagementPage) },
  { path: 'orders', title: 'Manage Orders', loadComponent: () => import('./pages/manage-orders/manage-orders.page').then((m) => m.ManageOrdersPage) },
  { path: '', pathMatch: 'full', title: 'Dashboard Home', loadComponent: () => import('./pages/dashboard-home/dashboard-home.page').then((m) => m.DashboardHomePage) },
];
