// Owner: Taimaa — the URLs of the "Companies" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';

export const COMPANIES_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Companies Listing', loadComponent: () => import('./pages/companies-listing/companies-listing.page').then((m) => m.CompaniesListingPage) },
  { path: ':id', title: 'Company Profile', loadComponent: () => import('./pages/company-profile/company-profile.page').then((m) => m.CompanyProfilePage) },
];
