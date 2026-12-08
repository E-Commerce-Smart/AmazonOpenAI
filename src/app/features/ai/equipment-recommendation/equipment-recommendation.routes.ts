// Owner: Taimaa — module #3 AI Equipment Recommendation
import { Routes } from '@angular/router';

export const EQUIPMENT_RECOMMENDATION_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Equipment Recommendation', loadComponent: () => import('./equipment-recommendation.page').then((m) => m.EquipmentRecommendationPage) },
];
