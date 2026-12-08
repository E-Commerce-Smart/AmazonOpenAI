// Owner: Sara Alrjoub — module #19 AI Dynamic Pricing Advisor
import { Routes } from '@angular/router';

export const PRICING_ADVISOR_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Dynamic Pricing Advisor', loadComponent: () => import('./pricing-advisor.page').then((m) => m.PricingAdvisorPage) },
];
