// Owner: Raghad — module #20 AI Risk & Contingency Planner
import { Routes } from '@angular/router';

export const RISK_PLANNER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Risk & Contingency Planner', loadComponent: () => import('./risk-planner.page').then((m) => m.RiskPlannerPage) },
];
