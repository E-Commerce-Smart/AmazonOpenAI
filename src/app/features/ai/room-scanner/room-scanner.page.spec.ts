import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Product } from '@data/models/product.model';
import type { RoomItem } from './room-scanner.logic';
import { RoomScannerPage } from './room-scanner.page';
import { RoomScannerService } from './room-scanner.service';

const chair = { id: 'p1', companyId: 'c1', name: 'Gold chair', images: [], offerType: 'sale', salePrice: 10, currency: 'JOD', quantity: { total: 100, sold: 0 } } as unknown as Product;
const savedEvent = { id: 'e1', name: 'Lina wedding' } as unknown as EventPlan;
const matchedItems: RoomItem[] = [{ key: '0', kind: 'chair', query: 'chair', quantity: 30, product: chair }];

const aiAnswer = {
  data: {
    roomType: 'Hall',
    estimatedAreaM2: 120,
    placements: [{ kind: 'chair', item: 'Chairs', x: 40, y: 60, reason: 'Open floor', photoIndex: 0 }],
    products: [{ kind: 'chair', query: 'chair', quantity: 30 }],
  },
  suggestedItems: [],
};

async function createPage(options: { events?: EventPlan[]; loadError?: boolean; aiError?: Error; actionError?: boolean; query?: Record<string, string> } = {}) {
  const runJson = vi.fn().mockImplementation(() => (options.aiError ? Promise.reject(options.aiError) : Promise.resolve(aiAnswer)));
  const scanner = {
    loadEvents: vi.fn().mockImplementation(() => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(options.events ?? [savedEvent]))),
    matchProducts: vi.fn().mockResolvedValue(matchedItems),
    addToCart: vi.fn().mockImplementation(() => (options.actionError ? Promise.reject(new Error('offline')) : Promise.resolve(1))),
    addToRequirements: vi.fn().mockResolvedValue(1),
  };
  const query = options.query ?? {};
  await TestBed.configureTestingModule({
    imports: [RoomScannerPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: RoomScannerService, useValue: scanner },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1' }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query[key] ?? null } } } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(RoomScannerPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const photo = () => new File(['x'], 'room.jpg', { type: 'image/jpeg' });
  async function scanWith(files: File[] = [photo()]) {
    page.onPhotosChosen(files);
    await page.scan();
    fixture.detectChanges();
  }
  return { fixture, page, runJson, scanner, text, scanWith };
}

describe('RoomScannerPage', () => {
  const FAKE_PICTURE = 'data:image/jpeg;base64,FAKE';

  // jsdom has no canvas: the tests give the image helper a small fake browser, so the real resize code still runs.
  beforeEach(() => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 4000, height: 3000, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(FAKE_PICTURE);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('starts with the photo form and no result', async () => {
    const { text } = await createPage();

    expect(text()).toContain('Photos of the room');
    expect(text()).not.toContain('Estimated area');
  });

  it('shows an error with a retry when the events cannot be loaded, and the form still works', async () => {
    const { text, scanner, page } = await createPage({ loadError: true });
    expect(text()).toContain('We could not load your events');
    expect(text()).toContain('Scan the room');

    scanner.loadEvents.mockResolvedValue([savedEvent]);
    await page.loadEvents();

    expect(page.events()).toHaveLength(1);
    expect(page.eventsError()).toBe('');
  });

  it('handles the browser submit of the form without reloading the page', async () => {
    const { fixture, text } = await createPage();
    const form = (fixture.nativeElement as HTMLElement).querySelector('form') as HTMLFormElement;
    const submitEvent = new Event('submit', { cancelable: true });

    form.dispatchEvent(submitEvent);
    fixture.detectChanges();

    expect(submitEvent.defaultPrevented).toBe(true);
    expect(text()).toContain('Choose at least one photo');
  });

  it('asks for a photo and does not call the AI without one', async () => {
    const { page, runJson, fixture, text } = await createPage();

    await page.scan();
    fixture.detectChanges();

    expect(runJson).not.toHaveBeenCalled();
    expect(text()).toContain('Choose at least one photo.');
  });

  it('resizes the photos, sends them with the request and shows the result', async () => {
    const { scanWith, runJson, text } = await createPage();

    await scanWith();

    expect(runJson).toHaveBeenCalledWith(expect.anything(), { photoCount: 1 }, [FAKE_PICTURE]);
    expect(text()).toContain('Hall');
    expect(text()).toContain('Estimated area: about 120 m²');
    expect(text()).toContain('Gold chair');
  });

  it('says so when a picture cannot be read, and does not ask the AI', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('bad image')));
    const { scanWith, runJson, text } = await createPage();

    await scanWith();

    expect(text()).toContain('We could not read one of the pictures');
    expect(runJson).not.toHaveBeenCalled();
  });

  it('shows the friendly message when the AI fails and keeps no result', async () => {
    const { scanWith, text, page } = await createPage({ aiError: new AiError('timeout') });

    await scanWith();

    expect(text()).toContain('The AI took too long to answer. Please try again.');
    expect(page.result()).toBeNull();
  });

  it('"Retake photos" goes back to the form', async () => {
    const { scanWith, page, fixture, text } = await createPage();
    await scanWith();

    page.retake();
    fixture.detectChanges();

    expect(page.result()).toBeNull();
    expect(text()).toContain('Scan the room');
  });

  it('adds to the cart only after the user confirms', async () => {
    const { scanWith, page, scanner } = await createPage();
    await scanWith();

    page.pendingAction.set('cart');
    expect(scanner.addToCart).not.toHaveBeenCalled();
    await page.onConfirm();

    expect(scanner.addToCart).toHaveBeenCalledWith('u1', matchedItems);
    expect(page.doneMessage()).toBe('1 item(s) added to your cart.');
    expect(page.pendingAction()).toBeNull();
  });

  it('adds nothing when the user cancels', async () => {
    const { scanWith, page, scanner } = await createPage();
    await scanWith();
    page.pendingAction.set('cart');

    page.pendingAction.set(null);
    await page.onConfirm();

    expect(scanner.addToCart).not.toHaveBeenCalled();
  });

  it('shows an error when the cart cannot be saved', async () => {
    const { scanWith, page } = await createPage({ actionError: true });
    await scanWith();
    page.pendingAction.set('cart');

    await page.onConfirm();

    expect(page.actionError()).toBe('We could not do that. Please try again.');
    expect(page.doneMessage()).toBe('');
  });

  it('wants an event before it adds requirements', async () => {
    const { scanWith, page, scanner } = await createPage();
    await scanWith();

    page.pendingAction.set('requirements');
    await page.onConfirm();
    expect(page.actionError()).toBe('Choose an event first.');
    expect(scanner.addToRequirements).not.toHaveBeenCalled();

    page.requirementEventId.set('e1');
    page.pendingAction.set('requirements');
    await page.onConfirm();

    expect(scanner.addToRequirements).toHaveBeenCalledWith('e1', matchedItems);
    expect(page.doneMessage()).toBe('1 line(s) added to the event requirements.');
  });

  it('knows the event of the link (?event=)', async () => {
    const { page } = await createPage({ query: { event: 'e1' } });

    expect(page.requirementEventId()).toBe('e1');
  });
});
