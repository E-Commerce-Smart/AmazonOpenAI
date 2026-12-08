// Owner: Alaa — module #27 Multi-Event Management
import { Routes } from '@angular/router';

export const MULTI_EVENT_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Multi-Event Management', loadComponent: () => import('./multi-event.page').then((m) => m.MultiEventPage) },
];
