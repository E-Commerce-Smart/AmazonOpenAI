// Owner: Sara Alrjoub — module #9 AI Seller Assistant
import { Routes } from '@angular/router';

export const SELLER_ASSISTANT_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Seller Assistant', loadComponent: () => import('./seller-assistant.page').then((m) => m.SellerAssistantPage) },
];
