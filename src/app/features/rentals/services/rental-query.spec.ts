// OWNER: Wadea (wadea) — tests of the rental choice read from a link.
import { choiceFromQuery } from './rental-query';

function queryOf(values: Record<string, string>) {
  return { get: (name: string) => values[name] ?? null };
}

describe('choiceFromQuery', () => {
  it('reads the dates and the quantity', () => {
    expect(choiceFromQuery(queryOf({ start: '2026-12-20', end: '2026-12-23', quantity: '2' }))).toEqual({ startDate: '2026-12-20', endDate: '2026-12-23', quantity: 2 });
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
