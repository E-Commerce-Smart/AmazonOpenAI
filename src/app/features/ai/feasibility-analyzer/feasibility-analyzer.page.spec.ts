// Tests of AI #16 Event Feasibility Analyzer.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import type { EventRequirement } from '@data/models/event-requirement.model';
import type { Product } from '@data/models/product.model';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { buildEventFacts, buildRequirement, clampScore, cleanSuggestion, keepRealProducts, scoreLabel } from './feasibility-analyzer.logic';
import { FeasibilityAnalyzerPage } from './feasibility-analyzer.page';
import { feasibilityPrompt } from './feasibility-analyzer.prompt';

const EVENT = {
  id: 'e1',
  userId: 'u1',
  name: 'Wedding',
  type: 'wedding',
  startDate: '2026-08-01',
  endDate: '2026-08-01',
  location: { name: 'Hall', address: 'Street', city: 'Amman' },
  attendees: 100,
  budget: { total: 1000, currency: 'JOD', allocations: [{ category: 'venue', planned: 700, actual: 0 }, { category: 'food', planned: 500, actual: 0 }] },
} as unknown as EventPlan;

const REQUIREMENTS = [
  { id: 'r1', eventId: 'e1', label: 'Chairs', status: 'open', estimatedCost: 300 },
  { id: 'r2', eventId: 'e1', label: 'Stage', status: 'linked' },
] as unknown as EventRequirement[];

const PRODUCT = { id: 'p1', name: 'Gold chair', offerType: 'rent', rentPriceDaily: 2, currency: 'JOD' } as unknown as Product;

const GOOD_ANSWER = {
  data: {
    score: 72,
    challenges: ['Many guests'],
    budgetGaps: ['Over budget'],
    missing: ['Sound'],
    suggestions: [
      { label: 'Chairs', category: 'furniture', quantity: 100, priority: 'high', reason: 'Seats', productId: 'p1' },
      { label: 'Fake item', category: 'decor', quantity: 2, priority: 'low', reason: 'x', productId: 'invented' },
    ],
  },
  suggestedItems: [],
};

async function createPage(options: { aiAnswer?: () => Promise<unknown>; events?: EventPlan[]; eventsResult?: unknown; createFails?: boolean } = {}) {
  const runJson = vi.fn().mockImplementation(options.aiAnswer ?? (() => Promise.resolve(GOOD_ANSWER)));
  const createRequirement = vi.fn().mockImplementation(() => (options.createFails ? throwError(() => new Error('offline')) : of({})));
  TestBed.configureTestingModule({
    providers: [
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
      { provide: AiGateway, useValue: { runJson } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: EventsRepository, useValue: { list: () => options.eventsResult ?? of(options.events ?? [EVENT]) } },
      { provide: EventRequirementsRepository, useValue: { list: () => of(REQUIREMENTS), create: createRequirement } },
      { provide: ProductsRepository, useValue: { list: () => of([PRODUCT]) } },
    ],
  });
  const fixture = TestBed.createComponent(FeasibilityAnalyzerPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, runJson, createRequirement, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('feasibility-analyzer logic', () => {
  it('keeps the score between 0 and 100', () => {
    expect(clampScore(150)).toBe(100);
    expect(clampScore(-5)).toBe(0);
    expect(clampScore('abc')).toBe(0);
    expect(clampScore(72.6)).toBe(73);
    expect(scoreLabel(80)).toBe('Looks feasible');
    expect(scoreLabel(20)).toBe('Risky: needs changes');
  });

  it('calculates the money facts in code', () => {
    const facts = buildEventFacts(EVENT, REQUIREMENTS);
    expect(facts.plannedTotal).toBe(1200);
    expect(facts.requirementsTotal).toBe(300);
    expect(facts.overBudgetBy).toBe(200);
    expect(facts.openRequirements).toBe(1);
    expect(facts.linkedRequirements).toBe(1);
  });

  it('cleans a suggestion: unknown category becomes other, bad quantity becomes 1', () => {
    const suggestion = cleanSuggestion({ label: ' Lights ', category: 'magic', quantity: 0, priority: 'urgent' });
    expect(suggestion).toMatchObject({ label: 'Lights', category: 'other', quantity: 1, priority: 'medium', productId: null });
    expect(cleanSuggestion({ label: '  ' })).toBeNull();
  });

  it('removes the link to a product that is not in the catalog', () => {
    const kept = keepRealProducts([{ label: 'A', category: 'decor', quantity: 1, priority: 'low', reason: '', productId: 'fake' }], new Set(['p1']));
    expect(kept[0].productId).toBeNull();
  });

  it('builds a requirement linked to the event, with the cost calculated from the product price', () => {
    const suggestion = { label: 'Chairs', category: 'furniture' as const, quantity: 10, priority: 'high' as const, reason: '', productId: 'p1' };
    expect(buildRequirement('e1', suggestion, null)).toMatchObject({ eventId: 'e1', status: 'open' });
    expect(buildRequirement('e1', suggestion, PRODUCT)).toMatchObject({ eventId: 'e1', status: 'linked', estimatedCost: 20, linkedItem: { id: 'p1', mode: 'rent' } });
  });
});

describe('feasibilityPrompt', () => {
  it('clamps the score and drops bad suggestions when reading the answer', () => {
    const parsed = feasibilityPrompt.parse({ score: 400, challenges: ['a'], suggestions: [{ label: '' }, { label: 'Ok' }] });
    expect(parsed.score).toBe(100);
    expect(parsed.suggestions).toHaveLength(1);
  });

  it('rejects an answer without score or challenges', () => {
    expect(() => feasibilityPrompt.parse({ challenges: [] })).toThrow();
    expect(() => feasibilityPrompt.parse({ score: 50 })).toThrow();
  });
});

describe('FeasibilityAnalyzerPage', () => {
  it('shows the empty state when the user has no events', async () => {
    const { text } = await createPage({ events: [] });
    expect(text()).toContain('No events yet');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createPage({ eventsResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load your events');
  });

  it('needs an event before it asks the AI', async () => {
    const { page, runJson } = await createPage();
    await page.analyze();
    expect(runJson).not.toHaveBeenCalled();
    expect(page.form.controls.eventId.touched).toBe(true);
  });

  it('shows the score within 0-100 and the lists', async () => {
    const { page, fixture, text } = await createPage();
    page.form.controls.eventId.setValue('e1');
    await page.analyze();
    fixture.detectChanges();
    expect(text()).toContain('Feasibility score: 72 / 100');
    expect(text()).toContain('Over budget');
    expect(text()).toContain('check before you rely on it');
  });

  it('adds a suggestion as a requirement of the event only after the confirmation', async () => {
    const { page, createRequirement } = await createPage();
    page.form.controls.eventId.setValue('e1');
    await page.analyze();
    page.suggestionToAdd.set(page.result()!.suggestions[0]);
    expect(createRequirement).not.toHaveBeenCalled();
    await page.confirmAdd();
    expect(createRequirement).toHaveBeenCalledTimes(1);
    expect(createRequirement.mock.calls[0][0]).toMatchObject({ eventId: 'e1', label: 'Chairs', status: 'linked' });
    expect(page.notice()).toContain('was added');
  });

  it('does not link an invented product id', async () => {
    const { page } = await createPage();
    page.form.controls.eventId.setValue('e1');
    await page.analyze();
    expect(page.result()!.suggestions[1].productId).toBeNull();
  });

  it('shows an error when the AI fails or adding fails', async () => {
    const failing = await createPage({ aiAnswer: () => Promise.reject(new Error('boom')) });
    failing.page.form.controls.eventId.setValue('e1');
    await failing.page.analyze();
    failing.fixture.detectChanges();
    expect(failing.text()).toContain('Could not check the event.');
  });

  it('shows an error when saving the requirement fails', async () => {
    TestBed.resetTestingModule();
    const { page } = await createPage({ createFails: true });
    page.form.controls.eventId.setValue('e1');
    await page.analyze();
    page.suggestionToAdd.set(page.result()!.suggestions[0]);
    await page.confirmAdd();
    expect(page.noticeError()).toContain('We could not add the requirement.');
  });
});
