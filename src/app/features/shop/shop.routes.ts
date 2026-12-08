// Owner: Wadea — the URLs of the "Cart, checkout & orders" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards';

export const SHOP_ROUTES: Routes = [
  { path: 'checkout', title: 'Checkout', canActivate: [authGuard], loadComponent: () => import('./pages/checkout/checkout.page').then((m) => m.CheckoutPage) },
  { path: 'payment', title: 'Payment', canActivate: [authGuard], loadComponent: () => import('./pages/payment/payment.page').then((m) => m.PaymentPage) },
  { path: 'orders', title: 'My Orders', canActivate: [authGuard], loadComponent: () => import('./pages/my-orders/my-orders.page').then((m) => m.MyOrdersPage) },
  { path: 'cart', title: 'Shopping Cart', canActivate: [authGuard], loadComponent: () => import('./pages/shopping-cart/shopping-cart.page').then((m) => m.ShoppingCartPage) },
  { path: 'confirmation/:id', title: 'Order Confirmation', canActivate: [authGuard], loadComponent: () => import('./pages/order-confirmation/order-confirmation.page').then((m) => m.OrderConfirmationPage) },
  { path: 'orders/:id', title: 'Order Details', canActivate: [authGuard], loadComponent: () => import('./pages/order-details/order-details.page').then((m) => m.OrderDetailsPage) },
];
