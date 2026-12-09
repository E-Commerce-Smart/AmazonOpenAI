// Module #13 AI Event Schedule Generator — the time maths and the rules, without Angular. The AI only suggests titles
// and times; this file decides what is allowed to be saved (no overlaps, everything inside the day).
import type { EventPlan } from '@data/models/event-plan.model';

export type ScheduleItemType = EventPlan['schedule'][number]['type'];
export const ITEM_TYPES: ScheduleItemType[] = ['session', 'break', 'setup', 'other'];

export const MAX_ITEMS = 40;
export const MAX_TITLE_LENGTH = 100;
export const MAX_SPEAKER_LENGTH = 60;
export const MAX_SPEAKERS = 20;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const NEW_ITEM_MINUTES = 30;
const TIME_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** One row of the schedule while the user edits it. */
export interface ScheduleItem {
  id: string;
  title: string;
  /** HH:mm */
  start: string;
  /** HH:mm */
  end: string;
  /** Empty text means no speaker. */
  speaker: string;
  type: ScheduleItemType;
}

export interface DayWindow {
  dayStart: string;
  dayEnd: string;
}

/** Minutes after midnight, or null when the text is not a time like 09:30 (9:30 is accepted too). */
export function toMinutes(time: string): number | null {
  const match = TIME_PATTERN.exec(time.trim());
  if (!match) return null;
  return Number(match[1]) * MINUTES_PER_HOUR + Number(match[2]);
}

export function toTime(minutes: number): string {
  const inDay = Math.min(Math.max(Math.round(minutes), 0), MINUTES_PER_DAY - 1);
  const hours = Math.floor(inDay / MINUTES_PER_HOUR);
  const rest = inDay % MINUTES_PER_HOUR;
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/** "9:5" is not a time, "9:05" is; the result is always written HH:mm. */
export function cleanTime(time: string): string | null {
  const minutes = toMinutes(time);
  return minutes === null ? null : toTime(minutes);
}

/** The speaker names typed one per line: no empty lines, no repeats, not too many, not too long. */
export function speakersFrom(text: string): string[] {
  const names = text
    .split('\n')
    .map((line) => line.trim().slice(0, MAX_SPEAKER_LENGTH))
    .filter((name) => name !== '');
  return [...new Set(names)].slice(0, MAX_SPEAKERS);
}

export interface PlanSizes {
  sessionCount: number;
  sessionMinutes: number;
  breakCount: number;
  breakMinutes: number;
}

/** Minutes the wished sessions and breaks need together. */
export function neededMinutes(sizes: PlanSizes): number {
  return sizes.sessionCount * sizes.sessionMinutes + sizes.breakCount * sizes.breakMinutes;
}

export function windowMinutes(window: DayWindow): number {
  const start = toMinutes(window.dayStart);
  const end = toMinutes(window.dayEnd);
  return start === null || end === null ? 0 : Math.max(end - start, 0);
}

/** A warning (not an error) when the wishes cannot fit in the day. */
export function capacityWarning(sizes: PlanSizes, window: DayWindow): string {
  const needed = neededMinutes(sizes);
  const available = windowMinutes(window);
  if (needed <= available) return '';
  return `Your sessions and breaks need ${needed} minutes, but the day has only ${available}. Some of them will not fit.`;
}

/** A row as the AI wrote it, before the code has checked it. */
export interface DraftItem {
  title: string;
  start: string;
  end: string;
  speaker?: string;
  type: ScheduleItemType;
}

export interface FittedSchedule {
  items: DraftItem[];
  /** Rows moved later because they overlapped the row before. */
  movedCount: number;
  /** Rows removed because they did not fit in the day any more. */
  droppedCount: number;
}

/** Puts the rows in time order and fixes overlaps by moving the later row after the earlier one. Rows that no longer
 *  fit inside the day are dropped. This is what makes the AI answer safe: it can never produce an overlap. */
export function fitToDay(drafts: DraftItem[], window: DayWindow): FittedSchedule {
  const dayStart = toMinutes(window.dayStart) ?? 0;
  const dayEnd = toMinutes(window.dayEnd) ?? MINUTES_PER_DAY - 1;
  const withMinutes = drafts
    .map((draft) => ({ draft, start: toMinutes(draft.start), end: toMinutes(draft.end) }))
    .filter((row): row is { draft: DraftItem; start: number; end: number } => row.start !== null && row.end !== null && row.end > row.start)
    .sort((first, second) => first.start - second.start);

  const items: DraftItem[] = [];
  let movedCount = 0;
  let droppedCount = drafts.length - withMinutes.length;
  let cursor = dayStart;
  for (const row of withMinutes) {
    const start = Math.max(row.start, cursor);
    const end = start + (row.end - row.start);
    if (end > dayEnd) {
      droppedCount++;
      continue;
    }
    if (start !== row.start) movedCount++;
    items.push({ ...row.draft, start: toTime(start), end: toTime(end) });
    cursor = end;
  }
  return { items, movedCount, droppedCount };
}

export interface RowProblem {
  itemId: string;
  message: string;
}

function problemOfRow(item: ScheduleItem, window: DayWindow): string {
  const start = toMinutes(item.start);
  const end = toMinutes(item.end);
  if (item.title.trim() === '') return 'Write a title.';
  if (start === null || end === null) return 'Use times like 09:30.';
  if (end <= start) return 'The end must be after the start.';
  if (start < (toMinutes(window.dayStart) ?? 0) || end > (toMinutes(window.dayEnd) ?? MINUTES_PER_DAY)) return `Keep it between ${window.dayStart} and ${window.dayEnd}.`;
  return '';
}

/** Everything that stops the schedule from being saved: empty titles, bad times, rows outside the day and overlaps. */
export function findProblems(items: ScheduleItem[], window: DayWindow): RowProblem[] {
  const problems: RowProblem[] = [];
  for (const item of items) {
    const message = problemOfRow(item, window);
    if (message) problems.push({ itemId: item.id, message });
  }
  const valid = items.filter((item) => problemOfRow(item, window) === '');
  for (const item of valid) {
    const other = valid.find((candidate) => candidate !== item && overlap(candidate, item));
    if (other) problems.push({ itemId: item.id, message: `Overlaps with "${other.title}".` });
  }
  return problems;
}

/** Two rows overlap when each starts before the other ends. Touching rows (one ends when the next starts) are fine. */
function overlap(first: ScheduleItem, second: ScheduleItem): boolean {
  const firstStart = toMinutes(first.start) ?? 0;
  const firstEnd = toMinutes(first.end) ?? 0;
  const secondStart = toMinutes(second.start) ?? 0;
  const secondEnd = toMinutes(second.end) ?? 0;
  return firstStart < secondEnd && secondStart < firstEnd;
}

export function problemOf(problems: RowProblem[], itemId: string): string {
  return problems.find((problem) => problem.itemId === itemId)?.message ?? '';
}

/** A new empty row that starts where the last row ends (or at the start of the day). */
export function newRow(id: string, items: ScheduleItem[], window: DayWindow): ScheduleItem {
  const lastEnd = items.reduce((latest, item) => Math.max(latest, toMinutes(item.end) ?? 0), toMinutes(window.dayStart) ?? 0);
  return { id, title: 'New session', start: toTime(lastEnd), end: toTime(lastEnd + NEW_ITEM_MINUTES), speaker: '', type: 'session' };
}

export function withIds(drafts: DraftItem[], firstNumber: number): ScheduleItem[] {
  return drafts.map((draft, index) => ({ id: `item-${firstNumber + index}`, title: draft.title, start: draft.start, end: draft.end, speaker: draft.speaker ?? '', type: draft.type }));
}

/** The rows in the shape of the event: in time order, a speaker only when there is one. */
export function scheduleToSave(items: ScheduleItem[]): EventPlan['schedule'] {
  return [...items]
    .sort((first, second) => (toMinutes(first.start) ?? 0) - (toMinutes(second.start) ?? 0))
    .map((item) => {
      const row = { id: item.id, title: item.title.trim(), start: item.start, end: item.end, type: item.type };
      const speaker = item.speaker.trim();
      return speaker ? { ...row, speaker } : row;
    });
}
