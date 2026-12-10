import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Category } from '@data/models/category.model';
import type { Company } from '@data/models/company.model';
import type { Product } from '@data/models/product.model';
import { emptyListing } from './seller-assistant.logic';
import { SellerAssistantPage } from './seller-assistant.page';
import { SellerAssistantService } from './seller-assistant.service';

const company = { id: 'co1', name: 'Gold Rentals', logoUrl: 'logo.png', location: { city: 'Amman' } } as Company;
const categories = [{ id: 'c1', name: 'Furniture', slug: 'furniture', type: 'product', isActive: true }] as Category[];
const ownProduct = { id: 'p1', companyId: 'co1', name: 'Old chair', description: 'Old text for the chair', categoryId: 'c1', offerType: 'sale', salePrice: 30, quantity: { total: 5, sold: 0 }, condition: 'good', tags: [], specifications: [], location: { city: 'Irbid' } } as unknown as Product;

const aiAnswer = { data: { name: 'Gold chair', description: 'A nice gold chair for parties.', categoryGuess: 'Furniture', keywords: ['chair', 'gold'], specs: [{ label: 'Color', value: 'Gold' }], priceSuggestion: 25 }, suggestedItems: [] };

interface Options {
  companyId?: string | null;
  loadError?: boolean;
  aiError?: Error;
  saveError?: boolean;
  query?: Record<string, string>;
  linkedProduct?: Product | 'missing';
}

async function createPage(options: Options = {}) {
  const runJson = vi.fn().mockImplementation(() => (options.aiError ? Promise.reject(options.aiError) : Promise.resolve(aiAnswer)));
  const assistant = {
    loadCompany: vi.fn().mockImplementation(() => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(company))),
    loadCategories: vi.fn().mockResolvedValue(categories),
    loadProduct: vi.fn().mockImplementation(() => (options.linkedProduct && options.linkedProduct !== 'missing' ? Promise.resolve(options.linkedProduct) : Promise.reject(new Error('not found')))),
    createDraft: vi.fn().mockImplementation(() => (options.saveError ? Promise.reject(new Error('offline')) : Promise.resolve({ id: 'new' }))),
    updateListing: vi.fn().mockImplementation((product: Product) => Promise.resolve({ ...product, name: 'Gold chair' })),
  };
  const query = options.query ?? {};
  const companyId = options.companyId === undefined ? 'co1' : options.companyId;
  await TestBed.configureTestingModule({
    imports: [SellerAssistantPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: SellerAssistantService, useValue: assistant },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1', companyId: companyId ?? undefined }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query[key] ?? null } } } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(SellerAssistantPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  async function write(file: File | null = new File(['x'], 'chair.jpg', { type: 'image/jpeg' })) {
    page.onPhotoChosen(file);
    await page.writeListing();
    fixture.detectChanges();
  }
  return { fixture, page, runJson, assistant, text, write };
}

describe('SellerAssistantPage', () => {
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

  it('starts with the photo form and no listing', async () => {
    const { text } = await createPage();

    expect(text()).toContain('Product photo');
    expect(text()).toContain('Write my listing');
    expect(text()).not.toContain('Review the listing');
  });

  it('shows a clear message when the account has no company', async () => {
    const { text } = await createPage({ companyId: null });

    expect(text()).toContain('not linked to a company');
  });

  it('shows an error with a retry when the company cannot be loaded', async () => {
    const { text, assistant, page } = await createPage({ loadError: true });
    expect(text()).toContain('We could not load your company');

    assistant.loadCompany.mockResolvedValue(company);
    await page.load();

    expect(page.loadError()).toBeNull();
    expect(page.company()).toBe(company);
  });

  it('handles the browser submit of the form without reloading the page', async () => {
    const { fixture, text } = await createPage();
    const form = (fixture.nativeElement as HTMLElement).querySelector('form') as HTMLFormElement;
    const submitEvent = new Event('submit', { cancelable: true });

    form.dispatchEvent(submitEvent);
    fixture.detectChanges();

    expect(submitEvent.defaultPrevented).toBe(true);
    expect(text()).toContain('Choose a photo of the product');
  });

  it('asks for a photo and does not call the AI without one', async () => {
    const { write, runJson, text } = await createPage();

    await write(null);

    expect(runJson).not.toHaveBeenCalled();
    expect(text()).toContain('Choose a photo of the product.');
  });

  it('sends the resized photo with the real category names and fills the editable form', async () => {
    const { write, runJson, page, text } = await createPage();

    await write();

    expect(runJson).toHaveBeenCalledWith(expect.anything(), { categoryNames: ['Furniture'], hasPhoto: true, currentName: undefined, currentDescription: undefined }, [FAKE_PICTURE]);
    expect(page.draft()).toMatchObject({ name: 'Gold chair', categoryId: 'c1', salePrice: 25, city: 'Amman' });
    expect(text()).toContain('Review the listing');
    expect(page.categoryNotFound()).toBe(false);
  });

  it('says so when the picture cannot be read, and does not ask the AI', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('bad image')));
    const { write, runJson, text } = await createPage();

    await write();

    expect(text()).toContain('We could not read this picture');
    expect(runJson).not.toHaveBeenCalled();
  });

  it('shows the friendly message when the AI fails and shows no form', async () => {
    const { write, text, page } = await createPage({ aiError: new AiError('timeout') });

    await write();

    expect(text()).toContain('The AI took too long to answer. Please try again.');
    expect(page.draft()).toBeNull();
  });

  it('creates a draft product only after the company confirms', async () => {
    const { write, page, assistant } = await createPage();
    await write();

    page.onFormSubmitted(page.draft()!);
    expect(assistant.createDraft).not.toHaveBeenCalled();
    await page.onConfirm();

    expect(assistant.createDraft).toHaveBeenCalledWith(expect.objectContaining({ name: 'Gold chair' }), company);
    expect(page.savedMessage()).toContain('The draft product is saved');
    expect(page.pendingValues()).toBeNull();
  });

  it('saves nothing when the company cancels', async () => {
    const { write, page, assistant } = await createPage();
    await write();
    page.onFormSubmitted(page.draft()!);

    page.pendingValues.set(null);
    await page.onConfirm();

    expect(assistant.createDraft).not.toHaveBeenCalled();
  });

  it('shows an error when the draft cannot be saved', async () => {
    const { write, page } = await createPage({ saveError: true });
    await write();
    page.onFormSubmitted(page.draft()!);

    await page.onConfirm();

    expect(page.saveError()).toBe('We could not save the listing. Please try again.');
    expect(page.savedMessage()).toBe('');
  });

  it('can start another listing after saving', async () => {
    const { write, page, fixture, text } = await createPage();
    await write();
    page.onFormSubmitted(page.draft()!);
    await page.onConfirm();

    page.startAgain();
    fixture.detectChanges();

    expect(page.draft()).toBeNull();
    expect(text()).toContain('Write my listing');
  });

  describe('?productId= (improve an existing listing)', () => {
    it('opens the product in the form and needs no photo', async () => {
      const { page, text, runJson } = await createPage({ query: { productId: 'p1' }, linkedProduct: ownProduct });

      expect(page.existingProduct()).toBe(ownProduct);
      expect(page.draft()).toMatchObject({ name: 'Old chair', salePrice: 30, city: 'Irbid' });
      expect(text()).toContain('Improving:');

      await page.writeListing();
      expect(runJson).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ hasPhoto: false, currentName: 'Old chair' }), undefined);
    });

    it('keeps the price the company already has when the AI writes again', async () => {
      const { page } = await createPage({ query: { productId: 'p1' }, linkedProduct: ownProduct });

      await page.writeListing();

      expect(page.draft()).toMatchObject({ name: 'Gold chair', salePrice: 30 });
    });

    it('updates the product instead of creating a new one', async () => {
      const { page, assistant } = await createPage({ query: { productId: 'p1' }, linkedProduct: ownProduct });
      page.onFormSubmitted(page.draft()!);

      await page.onConfirm();

      expect(assistant.updateListing).toHaveBeenCalledWith(ownProduct, expect.objectContaining({ name: 'Old chair' }));
      expect(assistant.createDraft).not.toHaveBeenCalled();
      expect(page.savedMessage()).toBe('The changes are saved.');
    });

    it('does not open a product of another company', async () => {
      const { page, text } = await createPage({ query: { productId: 'p1' }, linkedProduct: { ...ownProduct, companyId: 'other' } });

      expect(page.existingProduct()).toBeNull();
      expect(text()).toContain('not one of your products');
    });

    it('says so when the product does not exist, and still lets the company write a new listing', async () => {
      const { page, text } = await createPage({ query: { productId: 'nope' }, linkedProduct: 'missing' });

      expect(page.existingProduct()).toBeNull();
      expect(text()).toContain('We could not open that product');
      expect(text()).toContain('Write my listing');
    });
  });

  describe('Copy text', () => {
    it('copies the listing to the clipboard', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      const { page } = await createPage();

      await page.copyText({ ...emptyListing(), name: 'Gold chair', description: 'A nice chair' });

      expect(writeText).toHaveBeenCalledWith('Gold chair\n\nA nice chair');
      expect(page.copyMessage()).toBe('The text is copied.');
    });

    it('says so when the browser cannot copy', async () => {
      vi.stubGlobal('navigator', { clipboard: undefined });
      const { page } = await createPage();

      await page.copyText({ ...emptyListing(), name: 'Gold chair', description: 'A nice chair' });

      expect(page.copyMessage()).toContain('could not copy');
    });
  });
});
