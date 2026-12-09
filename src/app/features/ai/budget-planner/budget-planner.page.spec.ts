import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { BudgetPlannerPage } from './budget-planner.page';
import { BudgetPlannerService } from './budget-planner.service';

const weddingEvent = {
  id: 'e1',
  userId: 'u1',
  name: 'Lina wedding',
  type: 'wedding',
  attendees: 120,
  budget: { total: 4000, currency: 'USD', allocations: [{ category: 'Venue', planned: 1000, actual: 2500 }] },
} as unknown as EventPlan;

const aiAnswer = {
  data: {
    split: [{ category: 'Venue', percent: 50, reason: 'Big room' }, { category: 'Food', percent: 30, reason: '' }, { category: 'Decor', percent: 30, reason: '' }],
    warnings: ['AI warning'],
    savings: ['Rent chairs'],
  },
  suggestedItems: [],
};

async function createPage(options: { events?: EventPlan[]; loadError?: boolean; aiError?: Error; saveError?: boolean; query?: Record<string, string> } = {}) {
  const runJson = vi.fn().mockImplementation(() => (options.aiError ? Promise.reject(options.aiError) : Promise.resolve(aiAnswer)));
  const planner = {
    loadEvents: vi.fn().mockImplementation(() => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(options.events ?? [weddingEvent]))),
    saveBudget: vi.fn().mockImplementation(() => (options.saveError ? Promise.reject(new Error('offline')) : Promise.resolve(weddingEvent))),
  };
  const query = options.query ?? {};
  await TestBed.configureTestingModule({
    imports: [BudgetPlannerPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: BudgetPlannerService, useValue: planner },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1' }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query[key] ?? null } } } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(BudgetPlannerPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  async function plan(budget = 5000, guests = 100) {
    page.form.patchValue({ totalBudget: budget, attendees: guests });
    await page.onPlanClick();
    fixture.detectChanges();
  }
  return { fixture, page, runJson, planner, text, plan };
}

describe('BudgetPlannerPage', () => {
  it('shows a note when the user has no events, and the form still works', async () => {
    const { text, page } = await createPage({ events: [] });

    expect(text()).toContain('You have no events yet');
    expect(page.form).toBeTruthy();
  });

  it('shows an error with a retry when the events cannot be loaded', async () => {
    const { text, planner, page } = await createPage({ loadError: true });
    expect(text()).toContain('We could not load your events');

    planner.loadEvents.mockResolvedValue([weddingEvent]);
    await page.loadEvents();

    expect(page.events()).toHaveLength(1);
    expect(page.eventsError()).toBe('');
  });

  it('does not ask the AI when the form is invalid, and shows the errors', async () => {
    const { page, runJson, fixture, text } = await createPage();
    page.form.patchValue({ totalBudget: 0, attendees: 2.5 });

    await page.onPlanClick();
    fixture.detectChanges();

    expect(runJson).not.toHaveBeenCalled();
    expect(text()).toContain('The minimum is 1.');
    expect(text()).toContain('Enter a whole number.');
  });

  it('shows the split with percentages that total 100 and amounts calculated in code', async () => {
    const { page, plan, text } = await createPage({ events: [] });

    await plan(5000);

    const lines = page.plan()!.lines;
    expect(lines.reduce((total, line) => total + line.percent, 0)).toBe(100);
    expect(lines.reduce((total, line) => total + line.amount, 0)).toBeCloseTo(5000, 2);
    expect(text()).toContain('Venue');
    expect(text()).toContain('AI suggestion — check before you rely on it');
    expect(text()).toContain('Rent chairs');
    expect(text()).toContain('AI warning');
  });

  it('passes what the person cares about to the AI', async () => {
    const { page, plan, runJson } = await createPage({ events: [] });
    page.togglePriority('Photo');

    await plan();

    expect(runJson.mock.calls[0][1]).toMatchObject({ totalBudget: 5000, attendees: 100, priorities: ['Photo'] });
  });

  it('shows the friendly message when the AI fails', async () => {
    const { page, plan, text } = await createPage({ events: [], aiError: new AiError('timeout') });

    await plan();

    expect(text()).toContain('The AI took too long to answer. Please try again.');
    expect(page.plan()).toBeNull();
  });

  it('fills the form from the event of the link (?event=) and warns about money already spent', async () => {
    const { page, plan, text } = await createPage({ query: { event: 'e1' } });

    expect(page.form.getRawValue()).toMatchObject({ eventId: 'e1', totalBudget: 4000, currency: 'USD', eventType: 'wedding', attendees: 120 });

    await plan(4000, 120);

    expect(text()).toContain('You already spent 2500 USD on Venue');
  });

  it('cannot save without an event', async () => {
    const { plan, text } = await createPage({ events: [] });

    await plan();

    expect(text()).toContain('Choose an event above to save this budget on it.');
    expect(text()).not.toContain('Save as event budget');
  });

  it('saves only after the user confirms', async () => {
    const { page, plan, planner } = await createPage({ query: { event: 'e1' } });
    await plan(4000, 120);

    expect(planner.saveBudget).not.toHaveBeenCalled(); // nothing is saved just by planning
    await page.saveBudget();

    expect(planner.saveBudget).toHaveBeenCalledWith(weddingEvent, page.plan()!.lines, 4000, 'USD');
    expect(page.isConfirmOpen()).toBe(false);
    expect(page.savedMessage()).toBe('The budget is saved on your event.');
  });

  it('shows an error when saving fails', async () => {
    const { page, plan } = await createPage({ query: { event: 'e1' }, saveError: true });
    await plan(4000, 120);

    await page.saveBudget();

    expect(page.saveError()).toContain('could not save');
    expect(page.savedMessage()).toBe('');
  });
});
