// Owner: Wadea — module #8 AI Availability Assistant
import { Routes } from '@angular/router';

export const AVAILABILITY_ASSISTANT_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Availability Assistant', loadComponent: () => import('./availability-assistant.page').then((m) => m.AvailabilityAssistantPage) },
];
