// All the pages of the app. Each feature loads its own pages from its *.routes.ts file.
import { Routes } from '@angular/router';
import { authGuard, roleGuard } from '@core/auth/guards';
import { providerRedirectGuard } from '@shared/guards/provider-redirect.guard';
import { DashboardLayout } from '@shared/layouts/dashboard-layout';
import { PublicLayout } from '@shared/layouts/public-layout';

export const routes: Routes = [
  // Company dashboard (equipment: products, rentals, inventory, orders). A provider who opens an old /seller link is sent to /provider.
  {
    path: 'seller',
    component: DashboardLayout,
    data: { area: 'seller' },
    canActivate: [providerRedirectGuard, roleGuard('company')],
    children: [{ path: '', loadChildren: () => import('./features/seller/seller.routes').then((m) => m.SELLER_ROUTES) }],
  },

  // Service-provider dashboard (venues, catering, services). Some pages are the same as the seller pages.
  {
    path: 'provider',
    component: DashboardLayout,
    data: { area: 'provider' },
    canActivate: [roleGuard('provider')],
    children: [
      { path: 'services', title: 'My Offers', loadComponent: () => import('./features/seller/pages/manage-services/manage-services.page').then((m) => m.ManageServicesPage) },
      { path: 'bookings', title: 'Bookings', loadComponent: () => import('./features/seller/pages/manage-bookings/manage-bookings.page').then((m) => m.ManageBookingsPage) },
      { path: 'calendar', title: 'Calendar', loadComponent: () => import('./features/seller/pages/availability-calendar/availability-calendar.page').then((m) => m.AvailabilityCalendarPage) },
      { path: 'reports', title: 'Reports', loadComponent: () => import('./features/seller/pages/financial-reports/financial-reports.page').then((m) => m.FinancialReportsPage) },
      { path: 'profile', title: 'Profile', loadComponent: () => import('./features/seller/pages/company-profile-management/company-profile-management.page').then((m) => m.CompanyProfileManagementPage) },
      { path: '', loadChildren: () => import('./features/provider/provider.routes').then((m) => m.PROVIDER_ROUTES) },
    ],
  },

  // Admin dashboard
  {
    path: 'admin',
    component: DashboardLayout,
    data: { area: 'admin' },
    canActivate: [roleGuard('admin')],
    children: [
      { path: 'companies', loadChildren: () => import('./features/admin-companies/admin-companies.routes').then((m) => m.ADMIN_COMPANIES_ROUTES) },
      { path: 'users', loadChildren: () => import('./features/admin-users/admin-users.routes').then((m) => m.ADMIN_USERS_ROUTES) },
      { path: 'moderation', loadChildren: () => import('./features/admin-moderation/admin-moderation.routes').then((m) => m.ADMIN_MODERATION_ROUTES) },
      { path: '', loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES) },
    ],
  },

  // Everything else: header + footer layout
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: 'companies', loadChildren: () => import('./features/companies/companies.routes').then((m) => m.COMPANIES_ROUTES) },
      { path: 'products', loadChildren: () => import('./features/products/products.routes').then((m) => m.PRODUCTS_ROUTES) },
      { path: 'rentals', loadChildren: () => import('./features/rentals/rentals.routes').then((m) => m.RENTALS_ROUTES) },
      { path: 'shop', loadChildren: () => import('./features/shop/shop.routes').then((m) => m.SHOP_ROUTES) },
      { path: 'services', loadChildren: () => import('./features/services/services.routes').then((m) => m.SERVICES_ROUTES) },
      { path: 'bookings', loadChildren: () => import('./features/bookings/bookings.routes').then((m) => m.BOOKINGS_ROUTES) },
      { path: 'venues', loadChildren: () => import('./features/venues/venues.routes').then((m) => m.VENUES_ROUTES) },
      { path: 'catering', loadChildren: () => import('./features/catering/catering.routes').then((m) => m.CATERING_ROUTES) },
      { path: 'events', loadChildren: () => import('./features/events/events.routes').then((m) => m.EVENTS_ROUTES) },
      { path: 'auth', loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES) },
      { path: 'account', loadChildren: () => import('./features/account/account.routes').then((m) => m.ACCOUNT_ROUTES) },
      { path: 'dashboard', loadChildren: () => import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES) },
      { path: 'ai', loadChildren: () => import('./features/ai-hub/ai-hub.routes').then((m) => m.AI_HUB_ROUTES) },

      // AI features and advanced modules
      { path: 'ai/event-designer', canActivate: [authGuard], loadChildren: () => import('./features/ai/event-designer/event-designer.routes').then((m) => m.EVENT_DESIGNER_ROUTES) },
      { path: 'ai/room-scanner', canActivate: [authGuard], loadChildren: () => import('./features/ai/room-scanner/room-scanner.routes').then((m) => m.ROOM_SCANNER_ROUTES) },
      { path: 'ai/equipment-recommendation', loadChildren: () => import('./features/ai/equipment-recommendation/equipment-recommendation.routes').then((m) => m.EQUIPMENT_RECOMMENDATION_ROUTES) },
      { path: 'ai/offer-comparison', loadChildren: () => import('./features/ai/offer-comparison/offer-comparison.routes').then((m) => m.OFFER_COMPARISON_ROUTES) },
      { path: 'ai/budget-planner', canActivate: [authGuard], loadChildren: () => import('./features/ai/budget-planner/budget-planner.routes').then((m) => m.BUDGET_PLANNER_ROUTES) },
      { path: 'ai/shopping-assistant', canActivate: [authGuard], loadChildren: () => import('./features/ai/shopping-assistant/shopping-assistant.routes').then((m) => m.SHOPPING_ASSISTANT_ROUTES) },
      { path: 'ai/rental-advisor', loadChildren: () => import('./features/ai/rental-advisor/rental-advisor.routes').then((m) => m.RENTAL_ADVISOR_ROUTES) },
      { path: 'ai/availability-assistant', loadChildren: () => import('./features/ai/availability-assistant/availability-assistant.routes').then((m) => m.AVAILABILITY_ASSISTANT_ROUTES) },
      { path: 'ai/seller-assistant', canActivate: [roleGuard('company', 'provider')], loadChildren: () => import('./features/ai/seller-assistant/seller-assistant.routes').then((m) => m.SELLER_ASSISTANT_ROUTES) },
      { path: 'ai/image-enhancer', canActivate: [roleGuard('company', 'provider')], loadChildren: () => import('./features/ai/image-enhancer/image-enhancer.routes').then((m) => m.IMAGE_ENHANCER_ROUTES) },
      { path: 'ai/condition-checker', canActivate: [roleGuard('company', 'provider')], loadChildren: () => import('./features/ai/condition-checker/condition-checker.routes').then((m) => m.CONDITION_CHECKER_ROUTES) },
      { path: 'ai/package-builder', canActivate: [roleGuard('company', 'provider')], loadChildren: () => import('./features/ai/package-builder/package-builder.routes').then((m) => m.PACKAGE_BUILDER_ROUTES) },
      { path: 'ai/schedule-generator', canActivate: [authGuard], loadChildren: () => import('./features/ai/schedule-generator/schedule-generator.routes').then((m) => m.SCHEDULE_GENERATOR_ROUTES) },
      { path: 'ai/customer-support', loadChildren: () => import('./features/ai/customer-support/customer-support.routes').then((m) => m.CUSTOMER_SUPPORT_ROUTES) },
      { path: 'ai/visual-search', loadChildren: () => import('./features/ai/visual-search/visual-search.routes').then((m) => m.VISUAL_SEARCH_ROUTES) },
      { path: 'ai/feasibility-analyzer', canActivate: [authGuard], loadChildren: () => import('./features/ai/feasibility-analyzer/feasibility-analyzer.routes').then((m) => m.FEASIBILITY_ANALYZER_ROUTES) },
      { path: 'ai/layout-optimizer', canActivate: [authGuard], loadChildren: () => import('./features/ai/layout-optimizer/layout-optimizer.routes').then((m) => m.LAYOUT_OPTIMIZER_ROUTES) },
      { path: 'ai/quote-analyzer', canActivate: [authGuard], loadChildren: () => import('./features/ai/quote-analyzer/quote-analyzer.routes').then((m) => m.QUOTE_ANALYZER_ROUTES) },
      { path: 'ai/pricing-advisor', canActivate: [roleGuard('company', 'provider')], loadChildren: () => import('./features/ai/pricing-advisor/pricing-advisor.routes').then((m) => m.PRICING_ADVISOR_ROUTES) },
      { path: 'ai/risk-planner', canActivate: [authGuard], loadChildren: () => import('./features/ai/risk-planner/risk-planner.routes').then((m) => m.RISK_PLANNER_ROUTES) },
      { path: 'ai/sustainability-advisor', canActivate: [authGuard], loadChildren: () => import('./features/ai/sustainability-advisor/sustainability-advisor.routes').then((m) => m.SUSTAINABILITY_ADVISOR_ROUTES) },
      { path: 'modules/rfq-bidding', canActivate: [authGuard], loadChildren: () => import('./features/advanced/rfq-bidding/rfq-bidding.routes').then((m) => m.RFQ_BIDDING_ROUTES) },
      { path: 'modules/inventory-tracking', canActivate: [roleGuard('company', 'provider')], loadChildren: () => import('./features/advanced/inventory-tracking/inventory-tracking.routes').then((m) => m.INVENTORY_TRACKING_ROUTES) },
      { path: 'modules/digital-contracts', canActivate: [authGuard], loadChildren: () => import('./features/advanced/digital-contracts/digital-contracts.routes').then((m) => m.DIGITAL_CONTRACTS_ROUTES) },
      { path: 'modules/event-dashboard', canActivate: [authGuard], loadChildren: () => import('./features/advanced/event-dashboard/event-dashboard.routes').then((m) => m.EVENT_DASHBOARD_ROUTES) },
      { path: 'modules/event-collaboration', canActivate: [authGuard], loadChildren: () => import('./features/advanced/event-collaboration/event-collaboration.routes').then((m) => m.EVENT_COLLABORATION_ROUTES) },
      { path: 'modules/multi-event', canActivate: [authGuard], loadChildren: () => import('./features/advanced/multi-event/multi-event.routes').then((m) => m.MULTI_EVENT_ROUTES) },
      { path: 'modules/notifications', canActivate: [authGuard], loadChildren: () => import('./features/advanced/notifications/notifications.routes').then((m) => m.NOTIFICATIONS_ROUTES) },
      { path: 'modules/supplier-score', loadChildren: () => import('./features/advanced/supplier-score/supplier-score.routes').then((m) => m.SUPPLIER_SCORE_ROUTES) },
      { path: 'modules/post-event-analytics', canActivate: [authGuard], loadChildren: () => import('./features/advanced/post-event-analytics/post-event-analytics.routes').then((m) => m.POST_EVENT_ANALYTICS_ROUTES) },
      { path: 'modules/language-currency', loadChildren: () => import('./features/advanced/language-currency/language-currency.routes').then((m) => m.LANGUAGE_CURRENCY_ROUTES) },
      { path: 'modules/aramex-shipping', canActivate: [authGuard], loadChildren: () => import('./features/advanced/aramex-shipping/aramex-shipping.routes').then((m) => m.ARAMEX_SHIPPING_ROUTES) },

      // Style guide of the shared UI kit
      { path: 'ui-kit', loadComponent: () => import('@shared/ui-demo/ui-demo.page').then((m) => m.UiDemoPage) },

      // Home, About, Contact (must stay last)
      { path: '', loadChildren: () => import('./features/public/public.routes').then((m) => m.PUBLIC_ROUTES) },
      { path: '**', loadComponent: () => import('@shared/not-found/not-found.page').then((m) => m.NotFoundPage) },
    ],
  },
];
