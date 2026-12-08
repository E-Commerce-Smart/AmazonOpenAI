// Owner: Wadea — module #7 AI Rental Advisor
import { Routes } from '@angular/router';

export const RENTAL_ADVISOR_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Rental Advisor', loadComponent: () => import('./rental-advisor.page').then((m) => m.RentalAdvisorPage) },
];
