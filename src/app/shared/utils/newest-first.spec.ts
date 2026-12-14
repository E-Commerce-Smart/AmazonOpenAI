import { newestFirst } from './newest-first';

describe('newestFirst', () => {
  it('sorts by creation time including times within a day without mutating input', () => {
    const rows = [{ id: 'old', createdAt: '2026-12-14T08:00:00Z' }, { id: 'new', createdAt: '2026-12-14T10:00:00Z' }, { id: 'middle', createdAt: '2026-12-14T09:00:00Z' }];
    expect(newestFirst(rows).map(row => row.id)).toEqual(['new', 'middle', 'old']);
    expect(rows[0].id).toBe('old');
  });
  it('keeps missing, invalid and equal dates stable at the end', () => {
    const rows = [{ id: 'missing' }, { id: 'invalid', createdAt: 'invalid' }, { id: 'dated', createdAt: '2026-12-14' }];
    expect(newestFirst(rows).map(row => row.id)).toEqual(['dated', 'missing', 'invalid']);
  });
});