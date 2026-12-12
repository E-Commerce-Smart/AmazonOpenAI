// OWNER: Wadea (wadea) — tests of the rental choice read from a link.
import { choiceFromQuery, daysFromQuery } from './rental-query';

function queryOf(values: Record<string, string>) {
  return { get: (name: string) => values[name] ?? null };
}

describe('choiceFromQuery', () => {
  it('reads the dates and the quantity', () => {
    expect(choiceFromQuery(queryOf({ start: '2026-12-20', end: '2026-12-23', quantity: '2' }))).toEqual({ startDate: '2026-12-20', endDate: '2026-12-23', quantity: 2 });
  });

  it('also reads the names the product page uses (startDate, endDate)', () => {
    expect(choiceFromQuery(queryOf({ startDate: '2026-12-18', endDate: '2026-12-20', quantity: '6' }))).toEqual({ startDate: '2026-12-18', endDate: '2026-12-20', quantity: 6 });
  });

  it('ignores values that do not look right', () => {
    expect(choiceFromQuery(queryOf({ start: 'tomorrow', end: '2026-12-23', quantity: '0' }))).toEqual({ endDate: '2026-12-23' });
    expect(choiceFromQuery(queryOf({ quantity: '2.5' }))).toEqual({});
    expect(choiceFromQuery(queryOf({ quantity: 'many' }))).toEqual({});
  });

  it('gives nothing for a plain link', () => {
    expect(choiceFromQuery(queryOf({}))).toEqual({});
  });
});

describe('daysFromQuery', () => {
  it('reads the number of days', () => {
    expect(daysFromQuery(queryOf({ days: '3' }))).toBe(3);
  });

  it('gives 0 when the value is missing or wrong', () => {
    expect(daysFromQuery(queryOf({}))).toBe(0);
    expect(daysFromQuery(queryOf({ days: '0' }))).toBe(0);
    expect(daysFromQuery(queryOf({ days: '2.5' }))).toBe(0);
    expect(daysFromQuery(queryOf({ days: 'many' }))).toBe(0);
    expect(daysFromQuery(queryOf({ days: '9999' }))).toBe(0);
  });
});
