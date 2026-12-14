/** Newest registrations first; missing dates remain at the end. Never mutates the source. */
export function newestFirst<T extends { createdAt?: string }>(rows: readonly T[]): T[] {
  const timestamp = (value?: string): number => {
    const parsed = Date.parse(value ?? '');
    return Number.isFinite(parsed) ? parsed : -Infinity;
  };
  return [...rows].sort((a, b) => {
    const first = timestamp(a.createdAt); const second = timestamp(b.createdAt);
    return first === second ? 0 : first < second ? 1 : -1;
  });
}