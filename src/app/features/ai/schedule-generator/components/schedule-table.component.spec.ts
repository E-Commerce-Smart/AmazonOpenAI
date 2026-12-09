import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { ScheduleItem } from '../schedule-generator.logic';
import { ScheduleTableComponent, type RowChange } from './schedule-table.component';

const items: ScheduleItem[] = [
  { id: 'a', title: 'Opening', start: '09:00', end: '10:00', speaker: 'Sara', type: 'session' },
  { id: 'b', title: 'Coffee', start: '10:00', end: '10:15', speaker: '', type: 'break' },
];

async function create(problems = [{ itemId: 'b', message: 'Overlaps with "Opening".' }]) {
  await TestBed.configureTestingModule({ imports: [ScheduleTableComponent] }).compileComponents();
  const fixture = TestBed.createComponent(ScheduleTableComponent);
  fixture.componentRef.setInput('items', items);
  fixture.componentRef.setInput('problems', problems);
  fixture.detectChanges();
  const changes: RowChange[] = [];
  const removed: string[] = [];
  let addedCount = 0;
  fixture.componentInstance.changed.subscribe((change) => changes.push(change));
  fixture.componentInstance.removed.subscribe((id) => removed.push(id));
  fixture.componentInstance.added.subscribe(() => addedCount++);
  const root = fixture.nativeElement as HTMLElement;
  return { root, changes, removed, addedCount: () => addedCount };
}

describe('ScheduleTableComponent', () => {
  it('shows every row and the problem of a row', async () => {
    const { root } = await create();
    const text = root.textContent ?? '';

    expect(root.querySelectorAll('tbody tr')).toHaveLength(2);
    expect((root.querySelector('input[aria-label="Title"]') as HTMLInputElement).value).toBe('Opening');
    expect(text).toContain('Overlaps with "Opening".');
  });

  it('shows no problem text when there are none', async () => {
    const { root } = await create([]);

    expect(root.querySelector('.problem')).toBeNull();
  });

  it('tells the page when a time or a title changes', async () => {
    const { root, changes } = await create();
    const start = root.querySelector('input[aria-label="Start time"]') as HTMLInputElement;
    start.value = '09:30';
    start.dispatchEvent(new Event('change'));
    const title = root.querySelector('input[aria-label="Title"]') as HTMLInputElement;
    title.value = 'Welcome';
    title.dispatchEvent(new Event('change'));

    expect(changes).toEqual([
      { itemId: 'a', changes: { start: '09:30' } },
      { itemId: 'a', changes: { title: 'Welcome' } },
    ]);
  });

  it('tells the page when the type changes, and ignores a type that does not exist', async () => {
    const { root, changes } = await create();
    const select = root.querySelector('select') as HTMLSelectElement;
    select.value = 'break';
    select.dispatchEvent(new Event('change'));
    const component = TestBed.createComponent(ScheduleTableComponent).componentInstance;
    const seen: RowChange[] = [];
    component.changed.subscribe((change) => seen.push(change));
    component.onTypeChange(items[0], { target: { value: 'nonsense' } } as unknown as Event);

    expect(changes).toEqual([{ itemId: 'a', changes: { type: 'break' } }]);
    expect(seen).toEqual([]);
  });

  it('tells the page when a row is removed or a row is added', async () => {
    const { root, removed, addedCount } = await create();

    (root.querySelectorAll('button.link')[1] as HTMLButtonElement).click();
    (root.querySelector('button.secondary') as HTMLButtonElement).click();

    expect(removed).toEqual(['b']);
    expect(addedCount()).toBe(1);
  });
});
