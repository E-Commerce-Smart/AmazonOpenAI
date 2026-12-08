// Owner: Taimaa — module #6 AI Shopping Assistant
import { Routes } from '@angular/router';

export const SHOPPING_ASSISTANT_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Shopping Assistant', loadComponent: () => import('./shopping-assistant.page').then((m) => m.ShoppingAssistantPage) },
];
