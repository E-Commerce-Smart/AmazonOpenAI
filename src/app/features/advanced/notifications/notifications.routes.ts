// Owner: Wadea — module #28 Real-Time Notifications & Alerts
import { Routes } from '@angular/router';

export const NOTIFICATIONS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Real-Time Notifications & Alerts', loadComponent: () => import('./notifications.page').then((m) => m.NotificationsPage) },
];
