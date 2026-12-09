import { describe, expect, it } from 'vitest';
import {
  capacityWarning,
  cleanTime,
  findProblems,
  fitToDay,
  newRow,
  scheduleToSave,
  speakersFrom,
  toMinutes,
  toTime,
  withIds,
  type DraftItem,
  type ScheduleItem,
} from './schedule-generator.logic';

const day = { dayStart: '09:00', dayEnd: '17:00' };
function row(id: string, start: string, end: string, overrides: Partial<ScheduleItem> = {}): ScheduleItem {
  return { id, title: `Row ${id}`, start, end, speaker: '', type: 'session', ...overrides };
}
function draft(start: string, end: string, title = 'Talk'): DraftItem {
  return { title, start, end, type: 'session' };
}

describe('times', () => {
  it('reads good times and refuses bad ones', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(toMinutes('9:30')).toBe(570);
    expect(toMinutes('24:00')).toBeNull();
    expect(toMinutes('09:60')).toBeNull();
    expect(toMinutes('9:5')).toBeNull();
    expect(toMinutes('')).toBeNull();
  });

  it('writes times as HH:mm and keeps them inside one day', () => {
    expect(toTime(570)).toBe('09:30');
    expect(toTime(-5)).toBe('00:00');
    expect(toTime(5000)).toBe('23:59');
    expect(cleanTime('9:05')).toBe('09:05');
    expect(cleanTime('nine')).toBeNull();
  });
});

describe('speakersFrom', () => {
  it('trims, drops empty lines and repeats, and limits the count and length', () => {
    expect(speakersFrom(' Sara \n\nOmar\nSara\n')).toEqual(['Sara', 'Omar']);
    expect(speakersFrom(Array.from({ length: 30 }, (_, index) => `Name ${index}`).join('\n'))).toHaveLength(20);
    expect(speakersFrom('x'.repeat(100))[0]).toHaveLength(60);
    expect(speakersFrom('')).toEqual([]);
  });
});

describe('capacityWarning', () => {
  const sizes = { sessionCount: 4, sessionMinutes: 45, breakCount: 2, breakMinutes: 15 };

  it('is empty when everything fits', () => {
    expect(capacityWarning(sizes, day)).toBe('');
  });

  it('warns when the wishes need more time than the day has', () => {
    const warning = capacityWarning({ ...sizes, sessionCount: 20 }, day);

    expect(warning).toContain('need 930 minutes');
    expect(warning).toContain('only 480');
  });

  it('warns when the day itself is not valid', () => {
    expect(capacityWarning(sizes, { dayStart: 'x', dayEnd: 'y' })).toContain('only 0');
  });
});

describe('fitToDay', () => {
  it('puts the rows in time order', () => {
    const { items } = fitToDay([draft('11:00', '12:00', 'B'), draft('09:00', '10:00', 'A')], day);

    expect(items.map((item) => item.title)).toEqual(['A', 'B']);
  });

  it('moves an overlapping row after the row before it and keeps its length', () => {
    const { items, movedCount } = fitToDay([draft('09:00', '10:00', 'A'), draft('09:30', '10:30', 'B')], day);

    expect(items[1]).toMatchObject({ start: '10:00', end: '11:00' });
    expect(movedCount).toBe(1);
  });

  it('drops rows that do not fit in the day any more', () => {
    const { items, droppedCount } = fitToDay([draft('15:00', '16:30', 'A'), draft('16:00', '17:00', 'B')], day);

    expect(items.map((item) => item.title)).toEqual(['A']);
    expect(droppedCount).toBe(1);
  });

  it('moves a row that starts before the day to the start of the day, and drops one after the day', () => {
    const { items } = fitToDay([draft('07:00', '08:00', 'Early'), draft('18:00', '19:00', 'Late')], day);

    expect(items).toEqual([{ title: 'Early', start: '09:00', end: '10:00', type: 'session' }]);
  });

  it('drops rows with bad times or an end before the start', () => {
    const { items, droppedCount } = fitToDay([draft('xx', '10:00'), draft('11:00', '10:00'), draft('10:00', '10:00')], day);

    expect(items).toEqual([]);
    expect(droppedCount).toBe(3);
  });

  it('never gives back an overlap', () => {
    const messy = [draft('10:00', '12:00'), draft('09:00', '11:00'), draft('11:30', '12:30'), draft('09:00', '09:30')];
    const { items } = fitToDay(messy, day);

    expect(findProblems(withIds(items, 1), day)).toEqual([]);
  });
});

describe('findProblems', () => {
  it('finds nothing in a good schedule, also when rows only touch', () => {
    expect(findProblems([row('1', '09:00', '10:00'), row('2', '10:00', '11:00')], day)).toEqual([]);
  });

  it('flags an empty title, bad times and an end before the start', () => {
    const problems = findProblems([row('1', '09:00', '10:00', { title: ' ' }), row('2', 'xx', '10:00'), row('3', '11:00', '10:00')], day);

    expect(problems.map((problem) => problem.itemId)).toEqual(['1', '2', '3']);
    expect(problems[0].message).toContain('title');
    expect(problems[1].message).toContain('09:30');
    expect(problems[2].message).toContain('after the start');
  });

  it('flags rows outside the day', () => {
    const problems = findProblems([row('1', '08:00', '09:30'), row('2', '16:30', '18:00')], day);

    expect(problems).toHaveLength(2);
    expect(problems[0].message).toContain('between 09:00 and 17:00');
  });

  it('flags both rows of an overlap and names the other one', () => {
    const problems = findProblems([row('1', '09:00', '10:00'), row('2', '09:30', '10:30')], day);

    expect(problems.map((problem) => problem.itemId)).toEqual(['1', '2']);
    expect(problems[0].message).toContain('Row 2');
  });
});

describe('newRow and withIds', () => {
  it('starts a new row where the last one ends, or at the start of the day', () => {
    expect(newRow('x', [], day)).toMatchObject({ id: 'x', start: '09:00', end: '09:30', type: 'session' });
    expect(newRow('x', [row('1', '09:00', '11:15')], day)).toMatchObject({ start: '11:15', end: '11:45' });
  });

  it('gives each draft its own id and an empty speaker when there is none', () => {
    const items = withIds([draft('09:00', '10:00'), { ...draft('10:00', '11:00'), speaker: 'Sara' }], 5);

    expect(items.map((item) => item.id)).toEqual(['item-5', 'item-6']);
    expect(items.map((item) => item.speaker)).toEqual(['', 'Sara']);
  });
});

describe('scheduleToSave', () => {
  it('sorts by time, trims titles and keeps a speaker only when there is one', () => {
    const saved = scheduleToSave([row('2', '11:00', '12:00', { title: ' B ', speaker: ' Sara ' }), row('1', '09:00', '10:00')]);

    expect(saved).toEqual([
      { id: '1', title: 'Row 1', start: '09:00', end: '10:00', type: 'session' },
      { id: '2', title: 'B', start: '11:00', end: '12:00', type: 'session', speaker: 'Sara' },
    ]);
  });
});
