// Owner: Alaa — the URLs of the "Login & register" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';

export const AUTH_ROUTES: Routes = [
  { path: 'register', title: 'Register', loadComponent: () => import('./pages/register/register.page').then((m) => m.RegisterPage) },
  { path: 'login', title: 'Login', loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage) },
];
