import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Venue } from '@data/models/venue.model';
import { LayoutOptimizerPage } from './layout-optimizer.page';
import { LayoutOptimizerService } from './layout-optimizer.service';

const venues = [
  { id: 'v1', name: 'Grand Hall', areaSqm: 600, capacity: { min: 50, max: 300 } },
  { id: 'v2', name: 'Small Room', areaSqm: 90, capacity: { min: 10, max: 60 } },
] as Venue[];
const events = [{ id: 'e1', userId: 'u1', name: 'Tech day', attendees: 120 }, { id: 'e2', userId: 'u1', name: 'Quiet day', attendees: 0 }] as EventPlan[];
const aiAnswer = { data: { explanation: 'Rows face the stage.', tips: ['Keep aisles free.'] }, suggestedItems: [] };

interface Options {
  loadError?: boolean;
  noOptions?: boolean;
  aiError?: Error;
  saveError?: boolean;
  query?: Record<string, string>;
}

async function createPage(options: Options = {}) {
  const runJson = vi.fn().mockImplementation(() => (options.aiError ? Promise.reject(options.aiError) : Promise.resolve(aiAnswer)));
  const optimizer = {
    loadVenues: vi.fn().mockImplementation(() => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(options.noOptions ? [] : venues))),
    loadEvents: vi.fn().mockResolvedValue(options.noOptions ? [] : events),
    saveRequirements: vi.fn().mockImplementation(() => (options.saveError ? Promise.reject(new Error('offline')) : Promise.resolve({ added: 3, skipped: 1 }))),
  };
  const query = options.query ?? {};
  await TestBed.configureTestingModule({
    imports: [LayoutOptimizerPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: LayoutOptimizerService, useValue: optimizer },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1' }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query[key] ?? null } } } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(LayoutOptimizerPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  async function plan(values: Record<string, unknown> = {}) {
    page.form.patchValue({ width: 20, length: 30, guests: 100, ...values });
    await page.onPlanClick();
    fixture.detectChanges();
  }
  return { fixture, page, runJson, optimizer, text, plan };
}

describe('LayoutOptimizerPage', () => {
  it('shows the form with the venues and the events', async () => {
    const { text, optimizer } = await createPage();

    expect(optimizer.loadEvents).toHaveBeenCalledWith('u1');
    expect(text()).toContain('Grand Hall');
    expect(text()).toContain('Tech day');
    expect(text()).toContain('Plan the layout');
    expect(text()).not.toContain('Checks');
  });

  it('works with no venues and no events', async () => {
    const { text, plan, page } = await createPage({ noOptions: true });

    await plan();

    expect(page.plan()).not.toBeNull();
    expect(text()).toContain('Choose an event above to add the equipment');
  });

  it('shows an error with a retry when the venues cannot be loaded, and still lets the user plan', async () => {
    const { text, optimizer, page, plan } = await createPage({ loadError: true });
    expect(text()).toContain('We could not load your venues and events');

    await plan();
    expect(page.plan()).not.toBeNull();

    optimizer.loadVenues.mockResolvedValue(venues);
    await page.loadOptions();
    expect(page.optionsError()).toBe('');
    expect(page.venues()).toHaveLength(2);
  });

  it('fills the room size from the venue and says it is estimated', async () => {
    const { page, fixture, text } = await createPage();

    page.form.controls.venueId.setValue('v1');
    fixture.detectChanges();

    expect(page.form.controls.width.value).toBe(20);
    expect(page.form.controls.length.value).toBe(30);
    expect(text()).toContain('estimated as a rectangle');
  });

  it('fills the guests from the event, and keeps them when the event has none', async () => {
    const { page } = await createPage();

    page.form.controls.eventId.setValue('e1');
    expect(page.form.controls.guests.value).toBe(120);

    page.form.patchValue({ guests: 77 });
    page.form.controls.eventId.setValue('e2');
    expect(page.form.controls.guests.value).toBe(77);
  });

  it('preselects the venue and the event from the link', async () => {
    const { page } = await createPage({ query: { venue: 'v2', event: 'e1' } });

    expect(page.form.controls.venueId.value).toBe('v2');
    expect(page.form.controls.eventId.value).toBe('e1');
    expect(page.form.controls.guests.value).toBe(120);
  });

  it('ignores a link to a venue or an event that does not exist', async () => {
    const { page } = await createPage({ query: { venue: 'zzz', event: 'zzz' } });

    expect(page.form.controls.venueId.value).toBe('');
    expect(page.form.controls.eventId.value).toBe('');
  });

  it('does not plan when the form is not valid', async () => {
    const { page, plan, runJson } = await createPage();

    await plan({ width: 2 });
    await plan({ width: 20, guests: 0 });
    await plan({ guests: 100, screenCount: 9 });
    await plan({ screenCount: 0, length: null });

    expect(page.plan()).toBeNull();
    expect(runJson).not.toHaveBeenCalled();
  });

  it('draws the plan and the checks from the code, then asks the AI to explain it', async () => {
    const { plan, page, runJson, text } = await createPage();

    await plan({ screenCount: 1 });

    expect(page.plan()?.numbers.seatsPlaced).toBe(100);
    expect(runJson).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ guests: 100, layoutType: 'theatre', roomWidth: 20 }));
    expect(text()).toContain('Theatre layout');
    expect(text()).toContain('Checks');
    expect(text()).toContain('Rows face the stage.');
    expect(text()).toContain('Keep aisles free.');
  });

  it('uses the guest limit of the chosen venue', async () => {
    const { page, plan } = await createPage();
    page.form.controls.venueId.setValue('v2');

    await plan({ width: 20, length: 30, guests: 100 });

    expect(page.plan()?.checks.find((check) => check.id === 'venue')?.status).toBe('fail');
  });

  it('keeps the plan and offers a retry when the AI cannot explain it', async () => {
    const { plan, page, text, runJson } = await createPage({ aiError: new AiError('timeout') });

    await plan();

    expect(page.plan()).not.toBeNull();
    expect(page.answer()).toBeNull();
    expect(text()).toContain('the AI explanation is not available');
    expect(text()).toContain('The AI took too long to answer');

    runJson.mockResolvedValue(aiAnswer);
    await page.explain();
    expect(page.answer()?.explanation).toBe('Rows face the stage.');
    expect(page.explainNote()).toBe('');
  });

  it('uses a general note when something unexpected fails', async () => {
    const { plan, text } = await createPage({ aiError: new Error('boom') });

    await plan();

    expect(text()).toContain('the AI explanation is not available');
  });

  it('draws a new plan at once when the layout type changes', async () => {
    const { plan, page, runJson, fixture } = await createPage();
    await plan();
    const callsBefore = runJson.mock.calls.length;

    page.form.controls.layoutType.setValue('banquet');
    await fixture.whenStable();

    expect(page.plan()?.request.layoutType).toBe('banquet');
    expect(runJson.mock.calls.length).toBe(callsBefore + 1);
  });

  it('does not plan on a layout change before the first plan', async () => {
    const { page, runJson, fixture } = await createPage();

    page.form.controls.layoutType.setValue('classroom');
    await fixture.whenStable();

    expect(page.plan()).toBeNull();
    expect(runJson).not.toHaveBeenCalled();
  });

  it('cannot save without an event, or when a check failed', async () => {
    const { plan, page, text } = await createPage();

    await plan();
    expect(page.canSave()).toBe(false);
    page.onSaveClick();
    expect(page.isConfirmOpen()).toBe(false);

    page.form.controls.eventId.setValue('e1');
    await plan({ width: 8, length: 10, guests: 400 });
    expect(page.canSave()).toBe(false);
    expect(text()).toContain('Fix the problem marked above');
  });

  it('saves nothing until the user confirms, then adds the equipment lines to the event', async () => {
    const { plan, page, optimizer, text, fixture } = await createPage();
    page.form.controls.eventId.setValue('e1');
    await plan({ guests: 100, hasStage: true, screenCount: 1 });

    page.onSaveClick();
    expect(page.isConfirmOpen()).toBe(true);
    expect(optimizer.saveRequirements).not.toHaveBeenCalled();

    await page.saveToEvent();
    fixture.detectChanges();

    const [eventId, lines] = optimizer.saveRequirements.mock.calls[0];
    expect(eventId).toBe('e1');
    expect(lines.map((line: { label: string }) => line.label)).toEqual(['Chairs (theatre layout)', 'Stage (theatre layout)', 'Screens (theatre layout)']);
    expect(text()).toContain('Added 3 line(s)');
    expect(text()).toContain('1 line(s) were already there');
  });

  it('shows an error when saving fails and keeps the plan', async () => {
    const { plan, page, text, fixture } = await createPage({ saveError: true });
    page.form.controls.eventId.setValue('e1');
    await plan();

    await page.saveToEvent();
    fixture.detectChanges();

    expect(text()).toContain('We could not save to the event');
    expect(page.plan()).not.toBeNull();
  });

  it('does nothing when the confirmation is cancelled', async () => {
    const { plan, page, optimizer } = await createPage();
    page.form.controls.eventId.setValue('e1');
    await plan();

    page.onSaveClick();
    page.isConfirmOpen.set(false);

    expect(optimizer.saveRequirements).not.toHaveBeenCalled();
  });
});
