export type TrendPeriod = 'week' | 'month' | 'year';

/** Last seven days, six calendar months, or five calendar years, including today. */
export function orderTrend(dates: string[], period: TrendPeriod, today = new Date()) {
  const size = period === 'week' ? 7 : period === 'month' ? 6 : 5;
  const keyOf = (date: Date) => period === 'year' ? String(date.getFullYear())
    : period === 'month' ? `${date.getFullYear()}-${date.getMonth()}`
    : `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const points = Array.from({ length: size }, (_, index) => {
    const offset = index - size + 1;
    const date = period === 'week' ? new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
      : period === 'month' ? new Date(today.getFullYear(), today.getMonth() + offset, 1)
      : new Date(today.getFullYear() + offset, 0, 1);
    const label = period === 'year' ? String(date.getFullYear())
      : date.toLocaleDateString('en', period === 'week' ? { weekday: 'short' } : { month: 'short' });
    return { key: keyOf(date), label, fullLabel: date.toLocaleDateString('en', { year: 'numeric', month: 'long', ...(period === 'week' ? { day: 'numeric' as const } : {}) }), count: 0 };
  });
  for (const value of dates) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime()) || date > today) continue;
    const point = points.find(item => item.key === keyOf(date));
    if (point) point.count++;
  }
  return points;
}
