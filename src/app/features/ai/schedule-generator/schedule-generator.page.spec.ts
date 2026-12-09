import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { ScheduleGeneratorPage } from './schedule-generator.page';
import { ScheduleGeneratorService } from './schedule-generator.service';

const events = [
  { id: 'e1', userId: 'u1', name: 'Tech day', type: 'conference', schedule: [] },
  { id: 'e2', userId: 'u1', name: 'Wedding', type: 'wedding', schedule: [{ id: 'x', title: 'Old', start: '10:00', end: '11:00', type: 'session' }, { id: 'y', title: 'Old 2', start: '11:00', end: '12:00', type: 'break' }] },
] as unknown as EventPlan[];

const messyAnswer = {
  data: {
    items: [
      { title: 'Opening', start: '09:00', end: '10:00', type: 'session', speaker: 'Sara' },
      { title: 'Overlapping talk', start: '09:30', end: '10:30', type: 'session' },
      { title: 'Late night', start: '23:00', end: '23:30', type: 'other' },
    ],
  },
  suggestedItems: [],
};

interface Options {
  loadError?: boolean;
  noEvents?: boolean;
  aiError?: Error;
  saveError?: boolean;
  query?: Record<string, string>;
}

async function createPage(options: Options = {}) {
  const runJson = vi.fn().mockImplementation(() => (options.aiError ? Promise.reject(options.aiError) : Promise.resolve(messyAnswer)));
  const generator = {
    loadEvents: vi.fn().mockImplementation(() => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(options.noEvents ? [] : events))),
    saveSchedule: vi.fn().mockImplementation((event: EventPlan) => (options.saveError ? Promise.reject(new Error('offline')) : Promise.resolve({ ...event, schedule: [{ id: 'saved' }] }))),
  };
  const query = options.query ?? {};
  await TestBed.configureTestingModule({
    imports: [ScheduleGeneratorPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: ScheduleGeneratorService, useValue: generator },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1' }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query[key] ?? null } } } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ScheduleGeneratorPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  async function generate(eventId = 'e1') {
    page.form.controls.eventId.setValue(eventId);
    await page.onGenerateClick();
    fixture.detectChanges();
  }
  return { fixture, page, runJson, generator, text, generate };
}

describe('ScheduleGeneratorPage', () => {
  it('shows the form with the events of the user', async () => {
    const { text, generator } = await createPage();

    expect(generator.loadEvents).toHaveBeenCalledWith('u1');
    expect(text()).toContain('Tech day');
    expect(text()).toContain('Make my schedule');
    expect(text()).not.toContain('Suggested schedule');
  });

  it('says so when there are no events and still lets the user make a schedule', async () => {
    const { text } = await createPage({ noEvents: true });

    expect(text()).toContain('You have no events yet');
    expect(text()).toContain('Make my schedule');
  });

  it('shows an error with a retry when the events cannot be loaded', async () => {
    const { text, generator, page } = await createPage({ loadError: true });
    expect(text()).toContain('We could not load your events');

    generator.loadEvents.mockResolvedValue(events);
    await page.loadEvents();

    expect(page.eventsError()).toBe('');
    expect(page.events()).toHaveLength(2);
  });

  it('preselects the event from ?event=', async () => {
    const { page } = await createPage({ query: { event: 'e2' } });

    expect(page.form.controls.eventId.value).toBe('e2');
    expect(page.selectedEvent()?.name).toBe('Wedding');
  });

  it('does not call the AI when the form is not valid', async () => {
    const { page, runJson } = await createPage();

    page.form.patchValue({ sessionCount: 0 });
    await page.onGenerateClick();
    page.form.patchValue({ sessionCount: 4, breakMinutes: 500 });
    await page.onGenerateClick();
    page.form.patchValue({ breakMinutes: 15, dayStart: '17:00', dayEnd: '17:10' });
    await page.onGenerateClick();

    expect(runJson).not.toHaveBeenCalled();
    expect(page.form.hasError('dayTooShort')).toBe(true);
  });

  it('warns while typing when the sessions cannot fit in the day', async () => {
    const { page, fixture, text } = await createPage();

    page.form.patchValue({ sessionCount: 20, sessionMinutes: 60 });
    fixture.detectChanges();

    expect(text()).toContain('Some of them will not fit');
  });

  it('sends the day, the wishes and the speakers to the AI', async () => {
    const { generate, runJson, page } = await createPage();
    page.form.patchValue({ speakersText: 'Sara\nOmar' });

    await generate('e1');

    expect(runJson).toHaveBeenCalledWith(expect.anything(), {
      eventName: 'Tech day',
      eventType: 'conference',
      dayStart: '09:00',
      dayEnd: '17:00',
      sessionCount: 4,
      sessionMinutes: 45,
      breakCount: 2,
      breakMinutes: 15,
      speakers: ['Sara', 'Omar'],
    });
  });

  it('fixes the overlap and the row outside the day before the user sees the schedule, and says so', async () => {
    const { generate, page, text } = await createPage();

    await generate();

    expect(page.items().map((item) => [item.title, item.start, item.end])).toEqual([
      ['Opening', '09:00', '10:00'],
      ['Overlapping talk', '10:00', '11:00'],
    ]);
    expect(page.problems()).toEqual([]);
    expect(text()).toContain('Suggested schedule');
    expect(text()).toContain('1 row(s) were moved later');
    expect(text()).toContain('1 row(s) were removed');
  });

  it('works without an event and then cannot save', async () => {
    const { generate, page, text } = await createPage();

    await generate('');

    expect(page.hasSchedule()).toBe(true);
    expect(page.canSave()).toBe(false);
    expect(text()).toContain('Choose an event above to save this schedule');
  });

  it('flags an overlap that the user creates by editing and blocks saving', async () => {
    const { generate, page } = await createPage();
    await generate();

    page.onRowChanged({ itemId: 'item-2', changes: { start: '09:30' } });

    expect(page.problems().length).toBe(2);
    expect(page.canSave()).toBe(false);
    page.onSaveClick();
    expect(page.isConfirmOpen()).toBe(false);

    page.onRowChanged({ itemId: 'item-2', changes: { start: '10:00' } });
    expect(page.canSave()).toBe(true);
  });

  it('lets the user add and remove rows', async () => {
    const { generate, page } = await createPage();
    await generate();

    page.onRowAdded();
    expect(page.items()).toHaveLength(3);
    expect(page.items()[2]).toMatchObject({ start: '11:00', end: '11:30' });

    page.onRowRemoved('item-1');
    expect(page.items()).toHaveLength(2);
  });

  it('does not allow more than 40 rows', async () => {
    const { generate, page } = await createPage();
    await generate();

    for (let count = 0; count < 60; count++) page.onRowAdded();

    expect(page.items().length).toBeLessThanOrEqual(40);
  });

  it('cannot save an empty schedule', async () => {
    const { generate, page } = await createPage();
    await generate();

    page.items().forEach((item) => page.onRowRemoved(item.id));

    expect(page.canSave()).toBe(false);
  });

  it('shows the friendly message when the AI fails and shows no schedule', async () => {
    const { generate, text, page } = await createPage({ aiError: new AiError('timeout') });

    await generate();

    expect(text()).toContain('The AI took too long to answer. Please try again.');
    expect(page.hasSchedule()).toBe(false);
  });

  it('shows a general message when something unexpected fails', async () => {
    const { generate, text } = await createPage({ aiError: new Error('boom') });

    await generate();

    expect(text()).toContain('Something went wrong');
  });

  it('saves nothing until the user confirms, then saves on the chosen event', async () => {
    const { generate, page, generator, text, fixture } = await createPage();
    await generate('e1');

    page.onSaveClick();
    expect(page.isConfirmOpen()).toBe(true);
    expect(generator.saveSchedule).not.toHaveBeenCalled();

    await page.saveSchedule();
    fixture.detectChanges();

    const [event, items] = generator.saveSchedule.mock.calls[0];
    expect(event.id).toBe('e1');
    expect(items).toHaveLength(2);
    expect(text()).toContain('The schedule is saved on your event');
    expect(page.events().find((candidate) => candidate.id === 'e1')?.schedule).toHaveLength(1);
  });

  it('warns that a schedule already on the event will be replaced', async () => {
    const { generate, page } = await createPage();
    await generate('e2');

    expect(page.confirmMessage()).toContain('2 rows already in this event');
  });

  it('keeps the schedule and shows an error when saving fails', async () => {
    const { generate, page, text, fixture } = await createPage({ saveError: true });
    await generate();

    await page.saveSchedule();
    fixture.detectChanges();

    expect(text()).toContain('We could not save the schedule');
    expect(page.items()).toHaveLength(2);
  });

  it('does nothing when the confirmation is cancelled', async () => {
    const { generate, page, generator } = await createPage();
    await generate();

    page.onSaveClick();
    page.isConfirmOpen.set(false);

    expect(generator.saveSchedule).not.toHaveBeenCalled();
  });
});
