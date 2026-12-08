// Owner: Sara Alrjoub — module #12 AI Package Builder
import { Routes } from '@angular/router';

export const PACKAGE_BUILDER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Package Builder', loadComponent: () => import('./package-builder.page').then((m) => m.PackageBuilderPage) },
];
