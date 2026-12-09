import { describe, expect, it } from 'vitest';
import { findProblems, withIds } from './schedule-generator.logic';
import { parseScheduleAnswer, scheduleGeneratorPrompt, type ScheduleAnswer, type ScheduleInput } from './schedule-generator.prompt';

const input: ScheduleInput = {
  eventName: 'Tech day',
  eventType: 'conference',
  dayStart: '09:00',
  dayEnd: '17:00',
  sessionCount: 4,
  sessionMinutes: 45,
  breakCount: 2,
  breakMinutes: 15,
  speakers: ['Sara', 'Omar'],
};

function mockAnswerOf(value: ScheduleInput): ScheduleAnswer {
  if (!scheduleGeneratorPrompt.mockAnswer) throw new Error('the prompt has no mock answer');
  return scheduleGeneratorPrompt.mockAnswer(value);
}

describe('parseScheduleAnswer', () => {
  it('accepts a good answer and writes the times as HH:mm', () => {
    const answer = parseScheduleAnswer({ items: [{ start: '9:00', end: '10:00', title: 'Opening', speaker: 'Sara', type: 'session' }] });

    expect(answer.items).toEqual([{ title: 'Opening', start: '09:00', end: '10:00', type: 'session', speaker: 'Sara' }]);
  });

  it('turns an unknown type into "other" and leaves the speaker out when it is empty', () => {
    const answer = parseScheduleAnswer({ items: [{ start: '09:00', end: '10:00', title: 'Talk', speaker: '  ', type: 'keynote' }] });

    expect(answer.items).toEqual([{ title: 'Talk', start: '09:00', end: '10:00', type: 'other' }]);
  });

  it('drops rows with no title or bad times', () => {
    const answer = parseScheduleAnswer({
      items: [null, { start: '09:00', end: '10:00', title: '' }, { start: 'soon', end: '10:00', title: 'A' }, { start: '10:00', end: 5, title: 'B' }, { start: '10:00', end: '11:00', title: 'Good' }],
    });

    expect(answer.items.map((item) => item.title)).toEqual(['Good']);
  });

  it('rejects an answer without usable rows', () => {
    expect(() => parseScheduleAnswer(null)).toThrow();
    expect(() => parseScheduleAnswer({ items: [] })).toThrow();
    expect(() => parseScheduleAnswer({ items: 'nothing' })).toThrow();
  });

  it('keeps at most 40 rows and cuts long titles', () => {
    const many = Array.from({ length: 60 }, (_, index) => ({ start: '09:00', end: '09:10', title: `T${index}` }));

    expect(parseScheduleAnswer({ items: many }).items).toHaveLength(40);
    expect(parseScheduleAnswer({ items: [{ start: '09:00', end: '10:00', title: 'x'.repeat(300) }] }).items[0].title).toHaveLength(100);
  });
});

describe('scheduleGeneratorPrompt', () => {
  it('names the feature and gives the day, the wishes and the speakers', () => {
    const text = scheduleGeneratorPrompt.buildPrompt(input);

    expect(scheduleGeneratorPrompt.feature).toBe('schedule-generator');
    expect(text).toContain('09:00 to 17:00');
    expect(text).toContain('4 sessions of 45 minutes');
    expect(text).toContain('Sara, Omar');
  });

  it('says so when there are no speakers', () => {
    expect(scheduleGeneratorPrompt.buildPrompt({ ...input, speakers: [] })).toContain('none given');
  });

  it('has a mock answer that the parser accepts again', () => {
    const mock = mockAnswerOf(input);

    expect(scheduleGeneratorPrompt.parse(mock)).toEqual(mock);
  });

  it('makes a mock day with the wished sessions and breaks, speakers taking turns, and no overlap', () => {
    const { items } = mockAnswerOf(input);

    expect(items.filter((item) => item.type === 'session')).toHaveLength(4);
    expect(items.filter((item) => item.type === 'break')).toHaveLength(2);
    expect(items.filter((item) => item.type === 'session').map((item) => item.speaker)).toEqual(['Sara', 'Omar', 'Sara', 'Omar']);
    expect(findProblems(withIds(items, 1), { dayStart: '09:00', dayEnd: '17:00' })).toEqual([]);
  });

  it('does not put a break after the last session and stops when the day is full', () => {
    const last = mockAnswerOf({ ...input, sessionCount: 1, breakCount: 3 }).items;
    expect(last.map((item) => item.type)).toEqual(['session']);

    const short = mockAnswerOf({ ...input, dayEnd: '10:00', sessionCount: 5 }).items;
    expect(short.every((item) => item.end <= '10:00')).toBe(true);
  });

  it('works without speakers', () => {
    const { items } = mockAnswerOf({ ...input, speakers: [] });

    expect(items.every((item) => item.speaker === undefined)).toBe(true);
  });
});
