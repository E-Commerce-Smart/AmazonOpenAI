// Owner: Taimaa — module #4 AI Smart Offer Comparison
import { Routes } from '@angular/router';

export const OFFER_COMPARISON_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Smart Offer Comparison', loadComponent: () => import('./offer-comparison.page').then((m) => m.OfferComparisonPage) },
];
