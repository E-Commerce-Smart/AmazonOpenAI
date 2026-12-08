// Owner: Sara Aldoulat — module #22 RFQ & Vendor Bidding System
import { Routes } from '@angular/router';

export const RFQ_BIDDING_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'RFQ & Vendor Bidding System', loadComponent: () => import('./rfq-bidding.page').then((m) => m.RfqBiddingPage) },
];
