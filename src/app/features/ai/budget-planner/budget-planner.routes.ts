// Owner: Raghad — module #5 AI Budget Planner
import { Routes } from '@angular/router';

export const BUDGET_PLANNER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Budget Planner', loadComponent: () => import('./budget-planner.page').then((m) => m.BudgetPlannerPage) },
];
