// Owner: Alaa — module #18 AI Contract & Quote Analyzer
import { Routes } from '@angular/router';

export const QUOTE_ANALYZER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Contract & Quote Analyzer', loadComponent: () => import('./quote-analyzer.page').then((m) => m.QuoteAnalyzerPage) },
];
