// Owner: Raghad — module #16 AI Event Feasibility Analyzer
import { Routes } from '@angular/router';

export const FEASIBILITY_ANALYZER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Event Feasibility Analyzer', loadComponent: () => import('./feasibility-analyzer.page').then((m) => m.FeasibilityAnalyzerPage) },
];
