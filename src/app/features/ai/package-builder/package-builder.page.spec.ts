import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Company } from '@data/models/company.model';
import type { CatalogEntry } from './package-builder.logic';
import { PackageBuilderPage } from './package-builder.page';
import { PackageBuilderService } from './package-builder.service';

const company = { id: 'co1', name: 'Gold Rentals', logoUrl: 'logo.png' } as Company;
const catalog: CatalogEntry[] = [
  { kind: 'product', id: 'p1', name: 'Gold chair', unitPrice: 5, maxQuantity: 15, isPerPerson: false },
  { kind: 'service', id: 's1', name: 'Photographer', unitPrice: 150, maxQuantity: 100, isPerPerson: false },
];
const aiAnswer = {
  data: { name: 'Wedding set', description: 'A nice set.', items: [{ id: 'p1', kind: 'product', quantity: 10 }, { id: 's1', kind: 'service', quantity: 1 }, { id: 'invented', kind: 'product', quantity: 3 }] },
  suggestedItems: [],
};

interface Options {
  companyId?: string | null;
  loadError?: boolean;
  emptyCatalog?: boolean;
  aiError?: Error;
  saveError?: boolean;
}

async function createPage(options: Options = {}) {
  const runJson = vi.fn().mockImplementation(() => (options.aiError ? Promise.reject(options.aiError) : Promise.resolve(aiAnswer)));
  const builder = {
    loadCatalog: vi.fn().mockImplementation(() => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve({ company, catalog: options.emptyCatalog ? [] : catalog }))),
    savePackage: vi.fn().mockImplementation(() => (options.saveError ? Promise.reject(new Error('offline')) : Promise.resolve({ id: 'new' }))),
  };
  const companyId = options.companyId === undefined ? 'co1' : options.companyId;
  await TestBed.configureTestingModule({
    imports: [PackageBuilderPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: PackageBuilderService, useValue: builder },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1', companyId: companyId ?? undefined }) } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(PackageBuilderPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  async function build(guests: number | null = 50, budget: number | null = null) {
    page.form.patchValue({ attendees: guests, budget });
    await page.onBuildClick();
    fixture.detectChanges();
  }
  return { fixture, page, runJson, builder, text, build };
}

describe('PackageBuilderPage', () => {
  it('shows the form once the catalog is loaded', async () => {
    const { text, builder } = await createPage();

    expect(builder.loadCatalog).toHaveBeenCalledWith('co1');
    expect(text()).toContain('Build my package');
    expect(text()).not.toContain('Suggested package');
  });

  it('shows a clear message when the account has no company', async () => {
    const { text, builder } = await createPage({ companyId: null });

    expect(text()).toContain('not linked to a company');
    expect(builder.loadCatalog).not.toHaveBeenCalled();
  });

  it('shows an error with a retry when the catalog cannot be loaded', async () => {
    const { text, builder, page } = await createPage({ loadError: true });
    expect(text()).toContain('We could not load your items');

    builder.loadCatalog.mockResolvedValue({ company, catalog });
    await page.load();

    expect(page.loadError()).toBeNull();
    expect(page.catalog()).toHaveLength(2);
  });

  it('shows an empty state when the company has nothing to put in a package', async () => {
    const { text } = await createPage({ emptyCatalog: true });

    expect(text()).toContain('Nothing to build a package from');
  });

  it('asks for the guests and does not call the AI without them', async () => {
    const { build, runJson, text } = await createPage();

    await build(null);

    expect(runJson).not.toHaveBeenCalled();
    expect(text()).toContain('Build my package');
  });

  it('does not accept zero guests or a negative budget', async () => {
    const { build, runJson } = await createPage();

    await build(0);
    await build(10, -5);

    expect(runJson).not.toHaveBeenCalled();
  });

  it('sends the real catalog to the AI and shows the suggested lines with the total in code', async () => {
    const { build, runJson, page, text } = await createPage();

    await build(50, 400);

    expect(runJson).toHaveBeenCalledWith(expect.anything(), {
      eventType: 'wedding',
      attendees: 50,
      budget: 400,
      catalog: [{ id: 'p1', kind: 'product', name: 'Gold chair', unitPrice: 5 }, { id: 's1', kind: 'service', name: 'Photographer', unitPrice: 150 }],
    });
    expect(page.lines().map((line) => line.id)).toEqual(['p1', 's1']);
    expect(page.total()).toBe(200);
    expect(page.packageForm.controls.name.value).toBe('Wedding set');
    expect(text()).toContain('Suggested package');
    expect(text()).toContain('Package price: 200.00 JOD');
  });

  it('removes items the AI invented and says so', async () => {
    const { build, page, text } = await createPage();

    await build();

    expect(page.rejectedCount()).toBe(1);
    expect(text()).toContain('not in your catalog');
  });

  it('updates the total when the company changes a quantity, removes a line or adds a discount', async () => {
    const { build, page } = await createPage();
    await build();
    const chair = page.lines()[0];

    page.onQuantityChanged(chair, 100);
    expect(page.lines()[0].quantity).toBe(15);

    page.onQuantityChanged(page.lines()[0], 2);
    expect(page.total()).toBe(160);

    page.packageForm.controls.discountPercent.setValue(50);
    expect(page.total()).toBe(80);

    page.onLineRemoved(page.lines()[1]);
    expect(page.total()).toBe(5);
  });

  it('warns when the package costs more than the budget', async () => {
    const { build, page, text } = await createPage();

    await build(50, 100);

    expect(page.isOverBudget()).toBe(true);
    expect(text()).toContain('costs more than your budget');
  });

  it('shows the friendly message when the AI fails and shows no package', async () => {
    const { build, text, page } = await createPage({ aiError: new AiError('timeout') });

    await build();

    expect(text()).toContain('The AI took too long to answer. Please try again.');
    expect(page.hasPackage()).toBe(false);
  });

  it('shows a general message when something unexpected fails', async () => {
    const { build, text } = await createPage({ aiError: new Error('boom') });

    await build();

    expect(text()).toContain('Something went wrong');
  });

  it('does not ask to save a package with no name or no lines', async () => {
    const { build, page } = await createPage();
    await build();

    page.packageForm.controls.name.setValue('');
    page.onSaveClick();
    expect(page.isConfirmOpen()).toBe(false);

    page.packageForm.controls.name.setValue('Set');
    page.lines().forEach((line) => page.onLineRemoved(line));
    page.onSaveClick();
    expect(page.isConfirmOpen()).toBe(false);
  });

  it('rejects a discount above 50 percent', async () => {
    const { build, page } = await createPage();
    await build();

    page.packageForm.controls.discountPercent.setValue(60);
    page.onSaveClick();

    expect(page.isConfirmOpen()).toBe(false);
  });

  it('saves nothing until the company confirms, then saves a draft with the discounted price', async () => {
    const { build, page, builder, text, fixture } = await createPage();
    await build();
    page.packageForm.controls.discountPercent.setValue(10);

    page.onSaveClick();
    expect(page.isConfirmOpen()).toBe(true);
    expect(builder.savePackage).not.toHaveBeenCalled();

    await page.savePackage();
    fixture.detectChanges();

    const [values, savedCompany, lines] = builder.savePackage.mock.calls[0];
    expect(values).toMatchObject({ name: 'Wedding set', eventType: 'wedding', attendees: 50, discountPercent: 10 });
    expect(savedCompany).toBe(company);
    expect(lines).toHaveLength(2);
    expect(text()).toContain('as a draft package');
    expect(page.hasPackage()).toBe(false);
  });

  it('keeps the package and shows an error when saving fails', async () => {
    const { build, page, text, fixture } = await createPage({ saveError: true });
    await build();

    await page.savePackage();
    fixture.detectChanges();

    expect(text()).toContain('We could not save the package');
    expect(page.hasPackage()).toBe(true);
  });

  it('does nothing when the confirmation is cancelled', async () => {
    const { build, page, builder } = await createPage();
    await build();

    page.onSaveClick();
    page.isConfirmOpen.set(false);

    expect(builder.savePackage).not.toHaveBeenCalled();
    expect(page.hasPackage()).toBe(true);
  });
});
