// Owner: Eyad — module #1 AI Event Designer
import { Routes } from '@angular/router';

export const EVENT_DESIGNER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Event Designer', loadComponent: () => import('./event-designer.page').then((m) => m.EventDesignerPage) },
];
