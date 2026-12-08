// Owner: Eyad — module #2 AI Room Scanner
import { Routes } from '@angular/router';

export const ROOM_SCANNER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'AI Room Scanner', loadComponent: () => import('./room-scanner.page').then((m) => m.RoomScannerPage) },
];
