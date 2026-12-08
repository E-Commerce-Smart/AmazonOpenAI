// Owner: Sara Alrjoub — module #23 Smart Inventory & Equipment Tracking
import { Routes } from '@angular/router';

export const INVENTORY_TRACKING_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Smart Inventory & Equipment Tracking', loadComponent: () => import('./inventory-tracking.page').then((m) => m.InventoryTrackingPage) },
];
