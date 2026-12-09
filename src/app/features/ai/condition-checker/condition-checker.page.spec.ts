import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { InventoryItem } from '@data/models/inventory-item.model';
import type { Product } from '@data/models/product.model';
import { ConditionCheckerPage } from './condition-checker.page';
import { ConditionCheckerService } from './condition-checker.service';

const FAKE_PICTURE = 'data:image/jpeg;base64,FAKE';
const items = [
  { id: 'i1', companyId: 'co1', productId: 'p1', code: 'QR-1', condition: 'good', status: 'available', location: 'Store', history: [] },
  { id: 'i2', companyId: 'co1', productId: 'p2', code: 'QR-2', condition: 'fair', status: 'available', location: 'Store', history: [] },
] as unknown as InventoryItem[];
const products = [{ id: 'p1', name: 'Gold chair' }, { id: 'p2', name: 'Round table' }] as Product[];
const aiAnswer = { data: { rating: 'fair', findings: [{ type: 'scratch', severity: 'low', note: 'A scratch.' }], confidence: 0.8 }, suggestedItems: [] };

interface Options {
  companyId?: string | null;
  loadError?: boolean;
  noItems?: boolean;
  aiError?: Error;
  saveError?: boolean;
  query?: Record<string, string>;
}

async function createPage(options: Options = {}) {
  const runJson = vi.fn().mockImplementation(() => (options.aiError ? Promise.reject(options.aiError) : Promise.resolve(aiAnswer)));
  const checker = {
    loadInventory: vi.fn().mockImplementation(() => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve({ items: options.noItems ? [] : items, products }))),
    saveInspection: vi.fn().mockImplementation((item: InventoryItem, rating: string, entry: unknown) =>
      options.saveError ? Promise.reject(new Error('offline')) : Promise.resolve({ ...item, condition: rating, history: [entry] })),
  };
  const query = options.query ?? {};
  const companyId = options.companyId === undefined ? 'co1' : options.companyId;
  await TestBed.configureTestingModule({
    imports: [ConditionCheckerPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: ConditionCheckerService, useValue: checker },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1', companyId: companyId ?? undefined }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query[key] ?? null } } } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ConditionCheckerPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  async function check(itemId = 'i1', photos: File[] = [new File(['x'], 'chair.jpg', { type: 'image/jpeg' })]) {
    page.form.controls.itemId.setValue(itemId);
    page.onPhotosChosen(photos);
    await page.check();
    fixture.detectChanges();
  }
  return { fixture, page, runJson, checker, text, check };
}

describe('ConditionCheckerPage', () => {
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

  it('shows the form with the items of the company', async () => {
    const { text, checker } = await createPage();

    expect(checker.loadInventory).toHaveBeenCalledWith('co1');
    expect(text()).toContain('Gold chair — QR-1');
    expect(text()).toContain('Round table — QR-2');
    expect(text()).toContain('Check the condition');
  });

  it('shows a clear message when the account has no company', async () => {
    const { text, checker } = await createPage({ companyId: null });

    expect(text()).toContain('not linked to a company');
    expect(checker.loadInventory).not.toHaveBeenCalled();
  });

  it('shows an error with a retry when the inventory cannot be loaded', async () => {
    const { text, checker, page } = await createPage({ loadError: true });
    expect(text()).toContain('We could not load your inventory');

    checker.loadInventory.mockResolvedValue({ items, products });
    await page.load();

    expect(page.loadError()).toBeNull();
    expect(page.items()).toHaveLength(2);
  });

  it('shows an empty state when the company has no items', async () => {
    const { text } = await createPage({ noItems: true });

    expect(text()).toContain('No tracked items yet');
  });

  it('preselects the item from ?item=', async () => {
    const { page } = await createPage({ query: { item: 'i2' } });

    expect(page.form.controls.itemId.value).toBe('i2');
  });

  it('ignores an unknown ?item=', async () => {
    const { page } = await createPage({ query: { item: 'zzz' } });

    expect(page.form.controls.itemId.value).toBe('');
  });

  it('shows only the items of ?product=', async () => {
    const { page } = await createPage({ query: { product: 'p2' } });

    expect(page.shownItems().map((item) => item.id)).toEqual(['i2']);
  });

  it('asks for an item and a photo, and does not call the AI without them', async () => {
    const { page, runJson, text, fixture } = await createPage();

    await page.check();
    fixture.detectChanges();
    expect(runJson).not.toHaveBeenCalled();
    expect(text()).toContain('Choose at least one photo.');

    page.form.controls.itemId.setValue('i1');
    await page.check();
    expect(runJson).not.toHaveBeenCalled();
  });

  it('sends the resized photos and the item facts to the AI and shows the result', async () => {
    const { check, runJson, text, page } = await createPage();

    await check();

    expect(runJson).toHaveBeenCalledWith(expect.anything(), { productName: 'Gold chair', currentCondition: 'good', photoCount: 1, moment: 'after' }, [FAKE_PICTURE]);
    expect(page.answer()?.rating).toBe('fair');
    expect(text()).toContain('What the AI found');
    expect(text()).toContain('A scratch.');
  });

  it('says so when a picture cannot be read, and does not ask the AI', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('bad image')));
    const { check, runJson, text } = await createPage();

    await check();

    expect(text()).toContain('We could not read one of the pictures');
    expect(runJson).not.toHaveBeenCalled();
  });

  it('shows the friendly message when the AI fails and shows no result', async () => {
    const { check, text, page } = await createPage({ aiError: new AiError('timeout') });

    await check();

    expect(text()).toContain('The AI took too long to answer. Please try again.');
    expect(page.answer()).toBeNull();
  });

  it('shows a general message when something unexpected fails', async () => {
    const { check, text } = await createPage({ aiError: new Error('boom') });

    await check();

    expect(text()).toContain('Something went wrong');
  });

  it('saves nothing until the company confirms', async () => {
    const { check, page, checker } = await createPage();
    await check();

    page.onSaveClicked({ rating: 'fair', companyNote: '' });

    expect(page.pendingRating()).not.toBeNull();
    expect(checker.saveInspection).not.toHaveBeenCalled();
  });

  it('saves the confirmed rating with a history line and updates the list', async () => {
    const { check, page, checker, text, fixture } = await createPage();
    await check();

    page.onSaveClicked({ rating: 'damaged', companyNote: 'Looked myself' });
    await page.onConfirm();
    fixture.detectChanges();

    const [item, rating, entry] = checker.saveInspection.mock.calls[0];
    expect(item.id).toBe('i1');
    expect(rating).toBe('damaged');
    expect(entry).toMatchObject({ action: 'inspection', byUserId: 'u1' });
    expect(entry.notes).toContain('changed by the company');
    expect(entry.notes).toContain('Looked myself');
    expect(page.items()[0].condition).toBe('damaged');
    expect(page.answer()).toBeNull();
    expect(text()).toContain('Saved.');
  });

  it('keeps the result and shows an error when saving fails', async () => {
    const { check, page, text, fixture } = await createPage({ saveError: true });
    await check();

    page.onSaveClicked({ rating: 'fair', companyNote: '' });
    await page.onConfirm();
    fixture.detectChanges();

    expect(text()).toContain('We could not save the rating');
    expect(page.answer()).not.toBeNull();
    expect(page.items()[0].condition).toBe('good');
  });

  it('leaves the item untouched when the company cancels the confirmation', async () => {
    const { check, page, checker } = await createPage();
    await check();

    page.onSaveClicked({ rating: 'fair', companyNote: '' });
    page.pendingRating.set(null);

    expect(checker.saveInspection).not.toHaveBeenCalled();
    expect(page.answer()).not.toBeNull();
  });

  it('throws the result away and saves nothing when the company cancels the check', async () => {
    const { check, page, checker } = await createPage();
    await check();

    page.cancel();

    expect(page.answer()).toBeNull();
    expect(checker.saveInspection).not.toHaveBeenCalled();
  });

  it('does nothing on confirm when there is nothing pending', async () => {
    const { page, checker } = await createPage();

    await page.onConfirm();

    expect(checker.saveInspection).not.toHaveBeenCalled();
  });
});
