// Owner: Eyad — module #10 AI Product Image Enhancer
import { Routes } from '@angular/router';

export const IMAGE_ENHANCER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Product Image Enhancer', loadComponent: () => import('./image-enhancer.page').then((m) => m.ImageEnhancerPage) },
];
