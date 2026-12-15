// The URLs of the "Public pages" feature.
import { Routes } from '@angular/router';

export const PUBLIC_ROUTES: Routes = [
  {
    path: 'contact',
    title: 'Contact Us',
    loadComponent: () => import('./pages/contact/contact.page').then((m) => m.ContactPage),
  },
  {
    path: 'about',
    title: 'About Us',
    loadComponent: () => import('./pages/about/about.page').then((m) => m.AboutPage),
  },
  {
    path: '',
    pathMatch: 'full',
    title: 'VenueKit | Event Equipment & Venues',
    loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage),
  },
];
