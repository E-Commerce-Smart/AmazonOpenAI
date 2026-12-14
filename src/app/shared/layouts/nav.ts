// The links shown in the menus of the public site and the dashboards.
export interface NavItem { label: string; path: string; }
export const PUBLIC_NAV: NavItem[] = [
  {
    "label": "Home",
    "path": "/"
  },
  {
    "label": "Products",
    "path": "/products"
  },
  {
    "label": "Services",
    "path": "/services"
  },
  {
    "label": "Venues",
    "path": "/venues"
  },
  {
    "label": "Catering",
    "path": "/catering"
  },
  {
    "label": "Companies",
    "path": "/companies"
  },
  {
    "label": "About us",
    "path": "/about"
  },
  {
    "label": "Contact us",
    "path": "/contact"
  }
];
export const SELLER_NAV: NavItem[] = [
  {
    "label": "Dashboard Home",
    "path": "/seller"
  },
  {
    "label": "Manage Products",
    "path": "/seller/products"
  },
  {
    "label": "Manage Rentals",
    "path": "/seller/rentals"
  },
  {
    "label": "Inventory Management",
    "path": "/seller/inventory"
  },
  {
    "label": "Manage Services",
    "path": "/seller/services"
  },
  {
    "label": "Manage Bookings",
    "path": "/seller/bookings"
  },
  {
    "label": "Availability Calendar",
    "path": "/seller/calendar"
  },
  {
    "label": "Manage Orders",
    "path": "/seller/orders"
  },
  {
    "label": "Financial Reports",
    "path": "/seller/reports"
  },
  {
    "label": "Company Profile Management",
    "path": "/seller/profile"
  }
];
export const PROVIDER_NAV: NavItem[] = [
  {
    "label": "Provider Home",
    "path": "/provider"
  },
  {
    "label": "Services",
    "path": "/provider/services"
  },
  {
    "label": "Bookings",
    "path": "/provider/bookings"
  },
  {
    "label": "Calendar",
    "path": "/provider/calendar"
  },
  {
    "label": "Reports",
    "path": "/provider/reports"
  },
  {
    "label": "Profile",
    "path": "/provider/profile"
  }
];
export const ADMIN_NAV: NavItem[] = [
  {
    "label": "Admin Dashboard Home",
    "path": "/admin"
  },
  {
    "label": "Manage Users",
    "path": "/admin/users"
  },
  {
    "label": "Manage Companies",
    "path": "/admin/companies"
  },
  {
    "label": "Manage Products (Admin)",
    "path": "/admin/products"
  },
  {
    "label": "Manage Services & Venues",
    "path": "/admin/services-venues"
  },
  {
    "label": "Manage Categories",
    "path": "/admin/categories"
  },
  {
    "label": "Manage Orders & Rentals",
    "path": "/admin/orders-rentals"
  },
  {
    "label": "Manage Bookings (Admin)",
    "path": "/admin/bookings"
  },
  {
    "label": "Reports & Analytics",
    "path": "/admin/reports"
  },
  {
    "label": "Reviews & Comments",
    "path": "/admin/moderation"
  }
];
