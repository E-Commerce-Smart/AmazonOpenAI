// Owner: Sara Aldoulat — module #14 AI Customer Support
import { Routes } from '@angular/router';

export const CUSTOMER_SUPPORT_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Customer Support', loadComponent: () => import('./customer-support.page').then((m) => m.CustomerSupportPage) },
];
