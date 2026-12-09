// Owner: Alaa — module #24 Digital Contracts & Rental Deposits
import { Routes } from '@angular/router';

export const DIGITAL_CONTRACTS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Digital Contracts & Rental Deposits', loadComponent: () => import('./digital-contracts.page').then((m) => m.DigitalContractsPage) },
  { path: ':id', title: 'Rental contract', loadComponent: () => import('./contract-details.page').then((m) => m.ContractDetailsPage) },
];
