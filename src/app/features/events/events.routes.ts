// Owner: Raghad — the URLs of the "Event planning" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const EVENTS_ROUTES: Routes = [
  { path: 'new', title: 'Create Event', canActivate: [authGuard], loadComponent: () => import('./pages/create-event/create-event.page').then((m) => m.CreateEventPage) },
  { path: '', pathMatch: 'full', title: 'My Events', canActivate: [authGuard], loadComponent: () => import('./pages/my-events/my-events.page').then((m) => m.MyEventsPage) },
  { path: ':id/requirements', title: 'Event Requirements', canActivate: [authGuard], loadComponent: () => import('./pages/event-requirements/event-requirements.page').then((m) => m.EventRequirementsPage) },
  { path: ':id', title: 'Event Details', canActivate: [authGuard], loadComponent: () => import('./pages/event-details/event-details.page').then((m) => m.EventDetailsPage) },
];
