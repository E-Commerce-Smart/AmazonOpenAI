// Tests of AI #20 Risk & Contingency Planner.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { appendRiskNotes, cleanRisk, levelOf, riskLabel, riskScore, sortRisks, type Risk } from './risk-planner.logic';
import { RiskPlannerPage } from './risk-planner.page';
import { riskPrompt } from './risk-planner.prompt';

const EVENT = { id: 'e1', userId: 'u1', name: 'Wedding', type: 'wedding', startDate: '2026-08-01', description: 'My own notes.', location: { city: 'Amman' }, attendees: 80 } as unknown as EventPlan;

const LOW: Risk = { title: 'Low risk', probability: 'low', impact: 'low', plan: 'Wait' };
const HIGH: Risk = { title: 'Big risk', probability: 'high', impact: 'high', plan: 'Act' };
const MEDIUM: Risk = { title: 'Middle risk', probability: 'medium', impact: 'medium', plan: 'Watch' };

const AI_ANSWER = { data: { risks: [LOW, HIGH, MEDIUM] }, suggestedItems: [] };

async function createPage(options: { aiAnswer?: () => Promise<unknown>; events?: EventPlan[]; eventsResult?: unknown; updateFails?: boolean } = {}) {
  const runJson = vi.fn().mockImplementation(options.aiAnswer ?? (() => Promise.resolve(AI_ANSWER)));
  const update = vi.fn().mockImplementation(() => (options.updateFails ? throwError(() => new Error('offline')) : of({})));
  TestBed.configureTestingModule({
    providers: [
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
      { provide: AiGateway, useValue: { runJson } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: EventsRepository, useValue: { list: () => options.eventsResult ?? of(options.events ?? [EVENT]), update } },
    ],
  });
  const fixture = TestBed.createComponent(RiskPlannerPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, update, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('risk-planner logic', () => {
  it('turns any text into low, medium or high', () => {
    expect(levelOf('HIGH')).toBe('high');
    expect(levelOf(' low ')).toBe('low');
    expect(levelOf('banana')).toBe('medium');
    expect(levelOf(undefined)).toBe('medium');
  });

  it('multiplies probability and impact', () => {
    expect(riskScore(HIGH)).toBe(9);
    expect(riskScore(LOW)).toBe(1);
    expect(riskLabel(HIGH)).toBe('High');
    expect(riskLabel(MEDIUM)).toBe('Medium');
    expect(riskLabel(LOW)).toBe('Low');
  });

  it('sorts the highest risk first', () => {
    expect(sortRisks([LOW, HIGH, MEDIUM]).map((risk) => risk.title)).toEqual(['Big risk', 'Middle risk', 'Low risk']);
  });

  it('drops a risk without a title and fills a missing plan', () => {
    expect(cleanRisk({ probability: 'high' })).toBeNull();
    expect(cleanRisk({ title: ' Rain ' })).toEqual({ title: 'Rain', probability: 'medium', impact: 'medium', plan: 'No plan given.' });
  });

  it('keeps the existing description and adds the plan at the end', () => {
    const text = appendRiskNotes('My own notes.', [HIGH], '2026-12-09');
    expect(text.startsWith('My own notes.\n\nRisk plan (2026-12-09):')).toBe(true);
    expect(text).toContain('- Big risk (probability high, impact high): Act');
  });

  it('works when the description is empty', () => {
    expect(appendRiskNotes('  ', [HIGH], '2026-12-09')).toBe('Risk plan (2026-12-09):\n- Big risk (probability high, impact high): Act');
  });
});

describe('riskPrompt', () => {
  it('reads a good answer and sorts it', () => {
    const parsed = riskPrompt.parse({ risks: [LOW, HIGH] });
    expect(parsed.risks[0].title).toBe('Big risk');
  });

  it('rejects a bad answer', () => {
    expect(() => riskPrompt.parse({})).toThrow();
    expect(() => riskPrompt.parse({ risks: [{ nothing: true }] })).toThrow();
  });
});

describe('RiskPlannerPage', () => {
  it('shows the empty state when the user has no events', async () => {
    const { text } = await createPage({ events: [] });
    expect(text()).toContain('No events yet');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createPage({ eventsResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load your events.');
  });

  it('lists the risks sorted by level', async () => {
    const { page, fixture, text } = await createPage();
    page.form.controls.eventId.setValue('e1');
    await page.analyze();
    fixture.detectChanges();
    expect(page.risks().map((risk) => risk.title)).toEqual(['Big risk', 'Middle risk', 'Low risk']);
    expect(text()).toContain('check before you rely on it');
  });

  it('saves the plan only after the confirmation and keeps the old description', async () => {
    const { page, update } = await createPage();
    page.form.controls.eventId.setValue('e1');
    await page.analyze();
    page.askToSave.set(true);
    expect(update).not.toHaveBeenCalled();
    await page.confirmSave();
    const description = update.mock.calls[0][1].description as string;
    expect(description.startsWith('My own notes.')).toBe(true);
    expect(description).toContain('Big risk');
    expect(page.notice()).toContain('was added');
  });

  it('shows an error when saving fails', async () => {
    const { page } = await createPage({ updateFails: true });
    page.form.controls.eventId.setValue('e1');
    await page.analyze();
    await page.confirmSave();
    expect(page.noticeError()).toContain('We could not save the plan.');
  });

  it('shows an error when the AI fails', async () => {
    const { page, fixture, text } = await createPage({ aiAnswer: () => Promise.reject(new Error('boom')) });
    page.form.controls.eventId.setValue('e1');
    await page.analyze();
    fixture.detectChanges();
    expect(text()).toContain('Could not plan the risks.');
  });

  it('needs an event before it asks the AI', async () => {
    const { page } = await createPage();
    await page.analyze();
    expect(page.risks()).toEqual([]);
    expect(page.form.controls.eventId.touched).toBe(true);
  });
});
