// Owner: Eyad — module #11 AI Equipment Condition Checker
import { Routes } from '@angular/router';

export const CONDITION_CHECKER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Equipment Condition Checker', loadComponent: () => import('./condition-checker.page').then((m) => m.ConditionCheckerPage) },
];
