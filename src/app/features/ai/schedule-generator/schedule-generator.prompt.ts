// Module #13 AI Event Schedule Generator — the prompt and the check of the answer. The AI suggests rows; the code
// (schedule-generator.logic.ts) puts them in order and removes any overlap before the user sees them.
import type { AiPrompt } from '@core/ai';
import { ITEM_TYPES, MAX_ITEMS, MAX_SPEAKER_LENGTH, MAX_TITLE_LENGTH, cleanTime, toMinutes, toTime, type DraftItem, type ScheduleItemType } from './schedule-generator.logic';

export interface ScheduleInput {
  eventName: string;
  eventType: string;
  /** HH:mm */
  dayStart: string;
  /** HH:mm */
  dayEnd: string;
  sessionCount: number;
  sessionMinutes: number;
  breakCount: number;
  breakMinutes: number;
  speakers: string[];
}

export interface ScheduleAnswer {
  items: DraftItem[];
}

function typeOf(value: unknown): ScheduleItemType {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return ITEM_TYPES.find((type) => type === text) ?? 'other';
}

function parseItem(raw: unknown): DraftItem | null {
  const item = raw as Record<string, unknown> | null;
  if (!item) return null;
  const title = typeof item['title'] === 'string' ? item['title'].trim().slice(0, MAX_TITLE_LENGTH) : '';
  const start = typeof item['start'] === 'string' ? cleanTime(item['start']) : null;
  const end = typeof item['end'] === 'string' ? cleanTime(item['end']) : null;
  if (title === '' || start === null || end === null) return null;
  const speaker = typeof item['speaker'] === 'string' ? item['speaker'].trim().slice(0, MAX_SPEAKER_LENGTH) : '';
  return { title, start, end, type: typeOf(item['type']), ...(speaker ? { speaker } : {}) };
}

export function parseScheduleAnswer(raw: unknown): ScheduleAnswer {
  const answer = raw as Record<string, unknown> | null;
  const rawItems = Array.isArray(answer?.['items']) ? answer['items'].slice(0, MAX_ITEMS) : [];
  const items = rawItems.map(parseItem).filter((item): item is DraftItem => item !== null);
  if (items.length === 0) throw new Error('the schedule has no usable rows');
  return { items };
}

/** The mock builds a simple day: a session, then a break, and so on, with the speakers taking turns. */
function mockItems(input: ScheduleInput): DraftItem[] {
  const items: DraftItem[] = [];
  let cursor = toMinutes(input.dayStart) ?? 0;
  const dayEnd = toMinutes(input.dayEnd) ?? 0;
  let breaksLeft = input.breakCount;
  for (let number = 1; number <= input.sessionCount; number++) {
    if (cursor + input.sessionMinutes > dayEnd) break;
    const speaker = input.speakers.length > 0 ? input.speakers[(number - 1) % input.speakers.length] : undefined;
    items.push({ title: `Session ${number}`, start: toTime(cursor), end: toTime(cursor + input.sessionMinutes), type: 'session', ...(speaker ? { speaker } : {}) });
    cursor += input.sessionMinutes;
    const isLastSession = number === input.sessionCount;
    if (breaksLeft > 0 && !isLastSession && cursor + input.breakMinutes <= dayEnd) {
      items.push({ title: 'Break', start: toTime(cursor), end: toTime(cursor + input.breakMinutes), type: 'break' });
      cursor += input.breakMinutes;
      breaksLeft--;
    }
  }
  return items;
}

export const scheduleGeneratorPrompt: AiPrompt<ScheduleInput, ScheduleAnswer> = {
  feature: 'schedule-generator',
  system:
    'You plan the schedule of ONE day of an event. Answer ONLY with JSON: ' +
    `{"items":[{"start":"HH:mm","end":"HH:mm","title":"short title","speaker":"optional name","type":"${ITEM_TYPES.join('|')}"}]}. ` +
    'Use 24-hour times, stay inside the given start and end, never let two rows overlap, put the wished breaks between sessions, ' +
    'and use the given speaker names only (never invent names). You only suggest: the user edits and decides.',
  buildPrompt: (input) =>
    `Event: ${input.eventName} (${input.eventType}). The day runs from ${input.dayStart} to ${input.dayEnd}. ` +
    `Wanted: ${input.sessionCount} sessions of ${input.sessionMinutes} minutes and ${input.breakCount} breaks of ${input.breakMinutes} minutes. ` +
    `Speakers: ${input.speakers.length > 0 ? input.speakers.join(', ') : 'none given'}.`,
  parse: parseScheduleAnswer,
  mockAnswer: (input) => ({ items: mockItems(input) }),
};
