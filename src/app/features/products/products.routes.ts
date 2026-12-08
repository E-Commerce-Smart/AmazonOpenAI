// Owner: Taimaa — the URLs of the "Product marketplace" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const PRODUCTS_ROUTES: Routes = [
  { path: 'wishlist', title: 'Wishlist', canActivate: [authGuard], loadComponent: () => import('./pages/wishlist/wishlist.page').then((m) => m.WishlistPage) },
  { path: 'compare', title: 'Compare Products', loadComponent: () => import('./pages/compare-products/compare-products.page').then((m) => m.CompareProductsPage) },
  { path: 'search', title: 'Advanced Search', loadComponent: () => import('./pages/advanced-search/advanced-search.page').then((m) => m.AdvancedSearchPage) },
  { path: '', pathMatch: 'full', title: 'Products Listing', loadComponent: () => import('./pages/products-listing/products-listing.page').then((m) => m.ProductsListingPage) },
  { path: ':id', title: 'Product Details', loadComponent: () => import('./pages/product-details/product-details.page').then((m) => m.ProductDetailsPage) },
];
