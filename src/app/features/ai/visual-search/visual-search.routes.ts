// Owner: Eyad — module #15 AI Visual Product Search
import { Routes } from '@angular/router';

export const VISUAL_SEARCH_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Visual Product Search', loadComponent: () => import('./visual-search.page').then((m) => m.VisualSearchPage) },
];
