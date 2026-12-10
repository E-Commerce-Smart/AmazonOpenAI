import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Product } from '@data/models/product.model';
import type { DesignRequest } from './components/design-wizard.component';
import type { DesignZone } from './event-designer.logic';
import { EventDesignerPage } from './event-designer.page';
import { EventDesignerService } from './event-designer.service';

const chair = { id: 'p1', companyId: 'c1', name: 'Gold chair', images: [], offerType: 'both', salePrice: 10, rentPriceDaily: 2, currency: 'JOD', quantity: { total: 100, sold: 0 } } as unknown as Product;
const savedEvent = { id: 'e1', name: 'Lina wedding', type: 'wedding', attendees: 50, startDate: '2099-06-01', endDate: '2099-06-03', budget: { total: 0, currency: 'JOD', allocations: [] } } as unknown as EventPlan;

const request: DesignRequest = {
  eventId: '',
  eventType: 'wedding',
  attendees: 50,
  startDate: '2099-06-01',
  endDate: '2099-06-03',
  areaSquareMeters: 100,
  photo: null,
  style: 'Modern',
  budget: 500,
};

const matchedZones: DesignZone[] = [{ name: 'Seating', items: [{ key: '0-0', kind: 'chair', query: 'chair', quantity: 50, product: chair, mode: 'buy' }] }];

async function createPage(options: { events?: EventPlan[]; loadError?: boolean; aiError?: Error; zones?: DesignZone[]; actionError?: boolean; query?: Record<string, string> } = {}) {
  const runJson = vi.fn().mockImplementation(() =>
    options.aiError ? Promise.reject(options.aiError) : Promise.resolve({ data: { zones: [{ name: 'Seating', items: [{ kind: 'chair', query: 'chair', quantity: 50 }] }] }, suggestedItems: [] }),
  );
  const designer = {
    loadEvents: vi.fn().mockImplementation(() => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(options.events ?? [savedEvent]))),
    matchProducts: vi.fn().mockResolvedValue(options.zones ?? matchedZones),
    addToCart: vi.fn().mockImplementation(() => (options.actionError ? Promise.reject(new Error('offline')) : Promise.resolve(1))),
    addToRequirements: vi.fn().mockResolvedValue(1),
  };
  const query = options.query ?? {};
  await TestBed.configureTestingModule({
    imports: [EventDesignerPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: EventDesignerService, useValue: designer },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1' }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query[key] ?? null } } } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(EventDesignerPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  async function design(designRequest = request) {
    await page.design(designRequest);
    fixture.detectChanges();
  }
  return { fixture, page, runJson, designer, text, design };
}

describe('EventDesignerPage', () => {
  it('starts with the wizard and no result', async () => {
    const { text } = await createPage();

    expect(text()).toContain('Step 1 of 3');
    expect(text()).not.toContain('Suggested layout');
  });

  it('shows an error with a retry when the events cannot be loaded, and the wizard still works', async () => {
    const { text, designer, page } = await createPage({ loadError: true });
    expect(text()).toContain('We could not load your events');
    expect(text()).toContain('Step 1 of 3');

    designer.loadEvents.mockResolvedValue([savedEvent]);
    await page.loadEvents();

    expect(page.events()).toHaveLength(1);
    expect(page.eventsError()).toBe('');
  });

  it('shows the layout with real products and a total that is the sum of the cards', async () => {
    const { design, text, runJson } = await createPage();

    await design();

    expect(runJson.mock.calls[0][1]).toMatchObject({ eventType: 'wedding', attendees: 50, hasPhoto: false, budget: 500, currency: 'JOD' });
    expect(text()).toContain('Suggested layout');
    expect(text()).toContain('Gold chair');
    expect(text()).toContain('Total: 500.00 JOD of 500.00 JOD'); // 50 chairs x 10 JOD
    expect(text()).not.toContain('over your budget');
  });

  it('turns the total red when it is over the budget', async () => {
    const { design, text, fixture } = await createPage();

    await design({ ...request, budget: 300 });

    expect(text()).toContain('over your budget by 200.00 JOD');
    expect(fixture.nativeElement.querySelector('.total.over')).toBeTruthy();
  });

  it('prices the item again when the user switches from buy to rent', async () => {
    const { design, page, fixture, text } = await createPage();
    await design();

    page.onModeChange({ itemKey: '0-0', mode: 'rent' });
    fixture.detectChanges();

    expect(text()).toContain('Total: 200.00 JOD'); // 50 chairs x 2 JOD x 2 days
  });

  it('says so when no product of the platform matches', async () => {
    const { design, text } = await createPage({ zones: [{ name: 'Seating', items: [{ key: '0-0', kind: 'chair', query: 'chair', quantity: 50, product: null, mode: 'buy' }] }] });

    await design();

    expect(text()).toContain('We could not match any of these items');
    expect(text()).toContain('No matching product on the platform.');
  });

  it('shows the friendly message when the AI fails and keeps no result', async () => {
    const { design, text, page } = await createPage({ aiError: new AiError('timeout') });

    await design();

    expect(text()).toContain('The AI took too long to answer. Please try again.');
    expect(page.zones()).toEqual([]);
  });

  it('says so when the picture cannot be read, and does not ask the AI', async () => {
    const { design, text, runJson } = await createPage();

    await design({ ...request, photo: new File(['not an image'], 'room.jpg', { type: 'image/jpeg' }) });

    expect(text()).toContain('We could not read this picture');
    expect(runJson).not.toHaveBeenCalled();
  });

  it('asks again with the same answers when the user presses Regenerate', async () => {
    const { design, page, runJson } = await createPage();
    await design();

    await page.design(page.request()!);

    expect(runJson).toHaveBeenCalledTimes(2);
  });

  it('adds to the cart only after the user confirms', async () => {
    const { design, page, designer } = await createPage();
    await design();

    page.pendingAction.set('cart');
    expect(designer.addToCart).not.toHaveBeenCalled();
    await page.onConfirm();

    expect(designer.addToCart).toHaveBeenCalledWith('u1', matchedZones, '2099-06-01', '2099-06-03');
    expect(page.doneMessage()).toBe('1 item(s) added to your cart.');
    expect(page.pendingAction()).toBeNull();
  });

  it('adds nothing when the user cancels the confirmation', async () => {
    const { design, page, designer } = await createPage();
    await design();
    page.pendingAction.set('cart');

    page.pendingAction.set(null);
    await page.onConfirm();

    expect(designer.addToCart).not.toHaveBeenCalled();
  });

  it('shows an error when the cart cannot be saved', async () => {
    const { design, page } = await createPage({ actionError: true });
    await design();
    page.pendingAction.set('cart');

    await page.onConfirm();

    expect(page.actionError()).toBe('We could not do that. Please try again.');
    expect(page.doneMessage()).toBe('');
  });

  it('wants an event before it adds requirements, then adds them with the days of the event', async () => {
    const { design, page, designer } = await createPage();
    await design();

    page.pendingAction.set('requirements');
    await page.onConfirm();
    expect(page.actionError()).toBe('Choose an event first.');
    expect(designer.addToRequirements).not.toHaveBeenCalled();

    page.requirementEventId.set('e1');
    page.pendingAction.set('requirements');
    await page.onConfirm();

    expect(designer.addToRequirements).toHaveBeenCalledWith('e1', matchedZones, 2);
    expect(page.doneMessage()).toBe('1 line(s) added to the event requirements.');
  });

  it('knows the event of the link (?event=)', async () => {
    const { page } = await createPage({ query: { event: 'e1' } });

    expect(page.linkedEventId).toBe('e1');
    expect(page.requirementEventId()).toBe('e1');
  });
});
