import { orderTrend } from './order-trend';

describe('orderTrend', () => {
  const today = new Date(2026, 0, 3, 12);
  it('fills seven days, crossing years, and excludes invalid and future orders', () => {
    const points = orderTrend(['2025-12-31T10:00:00', '2026-01-03T09:00:00', '2026-01-04T10:00:00', 'invalid'], 'week', today);
    expect(points).toHaveLength(7);
    expect(points.map(point => point.count)).toEqual([0, 0, 0, 1, 0, 0, 1]);
  });
  it('includes empty calendar months and combines orders in the same month', () => {
    const points = orderTrend(['2025-12-01', '2025-12-15', '2025-07-01'], 'month', today);
    expect(points.map(point => point.label)).toEqual(['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan']);
    expect(points.map(point => point.count)).toEqual([0, 0, 0, 0, 2, 0]);
  });
  it('groups five years and returns zeros when there are no orders', () => {
    expect(orderTrend(['2022-06-01', '2025-03-01'], 'year', today).map(point => point.count)).toEqual([1, 0, 0, 1, 0]);
    expect(orderTrend([], 'week', today).every(point => point.count === 0)).toBe(true);
  });
});
