// Owner: Taimaa — module #31 Multi-Language & Multi-Currency
import { Routes } from '@angular/router';

export const LANGUAGE_CURRENCY_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Multi-Language & Multi-Currency', loadComponent: () => import('./language-currency.page').then((m) => m.LanguageCurrencyPage) },
];
