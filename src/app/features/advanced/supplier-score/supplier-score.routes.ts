// Owner: Sara Aldoulat — module #29 Supplier Performance & Quality Score
import { Routes } from '@angular/router';

export const SUPPLIER_SCORE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Supplier Performance & Quality Score', loadComponent: () => import('./supplier-score.page').then((m) => m.SupplierScorePage) },
];
