// Owner: Alaa — module #32 Aramex Delivery (mock)
import { Routes } from '@angular/router';

export const ARAMEX_SHIPPING_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Aramex Delivery (mock)', loadComponent: () => import('./aramex-shipping.page').then((m) => m.AramexShippingPage) },
];
