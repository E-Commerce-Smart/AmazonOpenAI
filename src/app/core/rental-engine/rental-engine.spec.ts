// OWNER: Wadea (wadea)
import { availableQuantity, quoteRental, rangesOverlap, rentalDays } from './rental-engine';

describe('rental engine', () => {
  it('brief example: 10 chairs x 2 JOD x 3 days = 60 JOD', () => {
    const q = quoteRental({ quantity: 10, unitPriceDaily: 2, startDate: '2026-12-20', endDate: '2026-12-23' });
    expect(q.days).toBe(3);
    expect(q.rentCost).toBe(60);
  });
  it('adds delivery and deposit to the amount due', () => {
    expect(quoteRental({ quantity: 10, unitPriceDaily: 2, startDate: '2026-12-20', endDate: '2026-12-23', deliveryFee: 5, depositAmount: 20 }).totalDue).toBe(85);
  });
  it('never returns negative days', () => expect(rentalDays('2026-12-23', '2026-12-20')).toBe(0));
  it('back-to-back rentals do not overlap', () => {
    expect(rangesOverlap('2026-12-20', '2026-12-23', '2026-12-23', '2026-12-25')).toBe(false);
    expect(rangesOverlap('2026-12-20', '2026-12-23', '2026-12-22', '2026-12-25')).toBe(true);
  });
  it('subtracts the busiest overlapping day, ignores non-holding statuses', () => {
    const rentals = [
      { quantity: 50, startDate: '2026-12-20', endDate: '2026-12-22', status: 'approved' },
      { quantity: 30, startDate: '2026-12-21', endDate: '2026-12-24', status: 'active' },
      { quantity: 99, startDate: '2026-12-20', endDate: '2026-12-24', status: 'rejected' },
    ];
    expect(availableQuantity({ total: 200, sold: 10 }, rentals, '2026-12-20', '2026-12-24')).toBe(200 - 10 - 80);
  });
});
