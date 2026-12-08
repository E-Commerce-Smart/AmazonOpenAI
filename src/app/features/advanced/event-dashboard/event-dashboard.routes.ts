// Owner: Raghad — module #25 Event Management Dashboard
import { Routes } from '@angular/router';

export const EVENT_DASHBOARD_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Event Management Dashboard', loadComponent: () => import('./event-dashboard.page').then((m) => m.EventDashboardPage) },
];
