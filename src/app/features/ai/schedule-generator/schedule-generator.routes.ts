// Owner: Raghad — module #13 AI Event Schedule Generator
import { Routes } from '@angular/router';

export const SCHEDULE_GENERATOR_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Event Schedule Generator', loadComponent: () => import('./schedule-generator.page').then((m) => m.ScheduleGeneratorPage) },
];
