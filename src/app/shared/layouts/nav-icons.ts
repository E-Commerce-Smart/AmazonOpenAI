// OWNER: Wadea (wadea) — one outline icon for each sidebar link. The menus come from nav.generated.ts (labels and paths only),
// so the icon is chosen from the last word of the path. Every icon is a list of SVG paths in a 24 x 24 box.
export const NAV_ICONS: Record<string, string[]> = {
  home: ['M3 11l9-7.5 9 7.5', 'M5.5 9.5V20h13V9.5', 'M10 20v-6h4v6'],
  orders: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6', 'M9 12h6'],
  rentals: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z', 'M12 7.5V12l3 2'],
  reports: ['M4 20V4', 'M4 20h16', 'M8 16v-4', 'M12 16V8', 'M16 16v-6'],
  profile: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4.5 20a7.5 7.5 0 0 1 15 0'],
  products: ['M12 3l8 4v10l-8 4-8-4V7z', 'M4 7l8 4 8-4', 'M12 11v10'],
  services: ['M4 8h16v11H4z', 'M9 8V5.5h6V8', 'M4 13h16'],
  bookings: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3.5V7', 'M16 3.5V7', 'M9 15l2 2 4-4'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3.5V7', 'M16 3.5V7'],
  inventory: ['M3.5 12h7v7h-7z', 'M13.5 12h7v7h-7z', 'M8.5 4.5h7v7h-7z'],
  users: ['M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11z', 'M3 19a6 6 0 0 1 12 0', 'M16 5.2a3.2 3.2 0 0 1 0 5.6', 'M17 13.6A6 6 0 0 1 21 19'],
  companies: ['M5 20V5h9v15', 'M14 10h5v10', 'M8 8.5h3', 'M8 12h3', 'M8 15.5h3', 'M3 20h18'],
  moderation: ['M4 5h16v11H9l-5 4z', 'M9 10.5l2 2 4-4'],
  categories: ['M4 4h6.5v6.5H4z', 'M13.5 4H20v6.5h-6.5z', 'M4 13.5h6.5V20H4z', 'M13.5 13.5H20V20h-6.5z'],
  moderation: ['M12 3.5l7 3v5.5c0 4.2-3 7.4-7 8.5-4-1.1-7-4.3-7-8.5V6.5z', 'M9 12l2.2 2.2L15.5 10'],
  fallback: ['M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z'],
};

/** The icons of the buttons at the bottom and top of the sidebar. */
export const SIDEBAR_ACTION_ICONS = {
  collapse: ['M4 5h16v14H4z', 'M9.5 5v14'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  backToSite: ['M10 4H5v16h5', 'M20 12H9', 'M13 8l-4 4 4 4'],
  logout: ['M10 4H5v16h5', 'M14 8l4 4-4 4', 'M18 12H9'],
  bell: ['M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z', 'M10 20a2 2 0 0 0 4 0'],
};

/** "/seller/orders" -> orders. The three dashboard home links ("/seller", "/provider", "/admin") get the home icon. */
export function iconForPath(path: string): string[] {
  const segments = path.split('/').filter(Boolean);
  if (segments.length <= 1) return NAV_ICONS['home'];
  const last = segments[segments.length - 1];
  const key = last === 'orders-rentals' ? 'orders' : last === 'services-venues' ? 'services' : last;
  return NAV_ICONS[key] ?? NAV_ICONS['fallback'];
}

/** The sidebar is narrow, so long page titles are shown short ("Manage Products (Admin)" becomes "Products"). The full title stays in the tooltip and the aria-label. */
const SHORT_LABELS: Record<string, string> = {
  'Admin Dashboard Home': 'Dashboard',
  'Dashboard Home': 'Dashboard',
  'Provider Home': 'Dashboard',
  'Manage Services & Venues': 'Services & venues',
  'Manage Orders & Rentals': 'Orders & rentals',
  'Reports & Analytics': 'Reports',
  'Reviews & Comments': 'Reviews',
  'Inventory Management': 'Inventory',
  'Availability Calendar': 'Calendar',
  'Financial Reports': 'Reports',
  'Company Profile Management': 'Profile',
  'My Offers': 'Offers',
};

export function shortNavLabel(label: string): string {
  const known = SHORT_LABELS[label];
  if (known) return known;
  // "Manage Users" -> "Users", "Manage Bookings (Admin)" -> "Bookings"
  return label.replace(/^Manage /, '').replace(/ \(Admin\)$/, '');
}
