import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import { productTracking } from './product-tracking';
describe('productTracking', () => {
  it('deduplicates order lines and identifies waiting delivery and active rentals', () => {
    const orders = [{ id: 'one', status: 'shipped', items: [{ productId: 'chair' }, { productId: 'chair' }] }] as Order[];
    const rentals = [{ id: 'rent', productId: 'light', status: 'active' }] as Rental[];
    const usage = productTracking(orders, rentals);
    expect(usage.get('chair')?.orders).toHaveLength(1); expect(usage.get('chair')?.active).toBe(true);
    expect(usage.get('light')?.active).toBe(true); expect(usage.has('unused')).toBe(false);
  });
  it('preserves historical links without calling completed or cancelled transactions active', () => {
    const usage = productTracking([{ id: 'one', status: 'delivered', items: [{ productId: 'chair' }] }, { id: 'two', status: 'cancelled', items: [{ productId: 'chair' }] }] as Order[], [{ productId: 'chair', status: 'returned' }] as Rental[]);
    expect(usage.get('chair')?.active).toBe(false); expect(usage.get('chair')?.orders).toHaveLength(2);
  });
});
