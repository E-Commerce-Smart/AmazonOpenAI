// Owner: Eyad — module #17 AI Venue Layout Optimizer
import { Routes } from '@angular/router';

export const LAYOUT_OPTIMIZER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Venue Layout Optimizer', loadComponent: () => import('./layout-optimizer.page').then((m) => m.LayoutOptimizerPage) },
];
