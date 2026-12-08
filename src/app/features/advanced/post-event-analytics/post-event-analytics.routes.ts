// Owner: Sara Aldoulat — module #30 Post-Event Analytics & Reports
import { Routes } from '@angular/router';

export const POST_EVENT_ANALYTICS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Post-Event Analytics & Reports', loadComponent: () => import('./post-event-analytics.page').then((m) => m.PostEventAnalyticsPage) },
];
