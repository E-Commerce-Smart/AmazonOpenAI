// Owner: Alaa — module #26 Event Collaboration & Team Management
import { Routes } from '@angular/router';

export const EVENT_COLLABORATION_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Event Collaboration & Team Management', loadComponent: () => import('./event-collaboration.page').then((m) => m.EventCollaborationPage) },
];
