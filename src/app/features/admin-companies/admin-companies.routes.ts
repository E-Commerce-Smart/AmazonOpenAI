// The URLs of the "Admin: companies" feature.
import { Routes } from '@angular/router';

export const ADMIN_COMPANIES_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Manage Companies', loadComponent: () => import('./pages/manage-companies/manage-companies.page').then((m) => m.ManageCompaniesPage) },
];
