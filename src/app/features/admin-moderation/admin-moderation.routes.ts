// Owner: Wadea — the URLs of the "Admin: reviews & comments" feature.
import { Routes } from '@angular/router';

export const ADMIN_MODERATION_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Reviews & Comments',
    loadComponent: () => import('./pages/moderate-feedback/moderate-feedback.page').then((m) => m.ModerateFeedbackPage),
  },
];
