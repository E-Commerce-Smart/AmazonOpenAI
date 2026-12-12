// Which pages are "my own pages" of a customer. The public layout shows the customer sidebar next to them.
const RENTAL_FLOW_PAGES = ['details', 'checkout', 'confirmation'];

/** True for the customer's own pages (dashboard, orders, rentals, bookings, events, wishlist, account). */
export function isAccountPath(url: string): boolean {
  const path = url.split(/[?#]/)[0].replace(/\/+$/, '');
  if (['/dashboard', '/shop/orders', '/rentals', '/bookings', '/events', '/products/wishlist'].includes(path)) return true;
  if (path.startsWith('/shop/orders/') || path.startsWith('/account/')) return true;
  // "/rentals/<id>" is an order page; the booking steps of a rental are not.
  const [, section, second] = path.split('/');
  return section === 'rentals' && !!second && !RENTAL_FLOW_PAGES.includes(second);
}
