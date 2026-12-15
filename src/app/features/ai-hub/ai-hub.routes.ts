// The URLs of the "AI tools hub (all AI features in one place)" feature.
import { Routes } from '@angular/router';

export const AI_HUB_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Tools', loadComponent: () => import('./pages/ai-tools/ai-tools.page').then((m) => m.AiToolsPage) },
];
