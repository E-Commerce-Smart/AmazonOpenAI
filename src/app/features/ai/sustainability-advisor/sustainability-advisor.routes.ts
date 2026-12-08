// Owner: Sara Aldoulat — module #21 AI Sustainability Advisor
import { Routes } from '@angular/router';

export const SUSTAINABILITY_ADVISOR_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Sustainability Advisor', loadComponent: () => import('./sustainability-advisor.page').then((m) => m.SustainabilityAdvisorPage) },
];
