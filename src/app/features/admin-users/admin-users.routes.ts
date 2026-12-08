// Owner: Alaa — the URLs of the "Admin: users" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';

export const ADMIN_USERS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Manage Users', loadComponent: () => import('./pages/manage-users/manage-users.page').then((m) => m.ManageUsersPage) },
];
