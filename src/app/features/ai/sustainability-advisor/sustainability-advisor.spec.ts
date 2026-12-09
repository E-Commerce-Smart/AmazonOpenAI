// OWNER: Alaa (alaa) — tests for module #21 AI Sustainability Advisor.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import type { EventRequirement } from '@data/models/event-requirement.model';
import type { Product } from '@data/models/product.model';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { SustainabilityAdvisorPage } from './sustainability-advisor.page';
import { filterCatalogAlternatives, sustainabilityAdvisorPrompt } from './sustainability-advisor.prompt';

function makeProduct(id: string, name: string): Product {
  return {
    id,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    companyId: 'c1',
    company: { name: 'Green Co', logoUrl: '' },
    categoryId: 'cat1',
    name,
    description: name,
    images: [],
    condition: 'new',
    specifications: [],
    offerType: 'rent',
    rentPriceDaily: 20,
    currency: 'JOD',
    quantity: { total: 5, sold: 0 },
    availability: { from: '2026-12-01', to: '2027-06-01' },
    location: { city: 'Amman' },
    tags: ['eco'],
    rating: { average: 4.8, count: 4 },
    status: 'published',
  };
}

describe('sustainabilityAdvisorPrompt', () => {
  it('filters out fake product ids and parses valid JSON', () => {
    const kept = filterCatalogAlternatives(
      [
        { currentId: 'p1', betterId: 'p2', reason: 'Reusable' },
        { currentId: 'p1', betterId: 'fake-id', reason: 'Invented' },
      ],
      new Set(['p1', 'p2']),
    );
    expect(kept).toHaveLength(1);
    expect(kept[0]?.betterId).toBe('p2');
    expect(() => sustainabilityAdvisorPrompt.parse({})).toThrow();
  });
});

describe('SustainabilityAdvisorPage', () => {
  it('replaces a requirement item with a greener catalog product after confirmation', async () => {
    const req: EventRequirement = {
      id: 'req1',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
      eventId: 'ev1',
      label: 'Plates',
      category: 'catering',
      quantity: 100,
      priority: 'medium',
      status: 'linked',
      linkedItem: { type: 'product', id: 'p1', mode: 'rent' },
    };
    const updateReq = vi.fn().mockImplementation((id, changes) => of({ ...req, ...changes, id }));
    const runJson = vi.fn().mockResolvedValue({
      data: {
        alternatives: [{ currentId: 'p1', betterId: 'p2', reason: 'Reusable ceramic' }],
        tips: ['Avoid plastic'],
      },
      suggestedItems: [],
      model: 'mock',
    });

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
        { provide: EventsRepository, useValue: { list: vi.fn().mockReturnValue(of([{ id: 'ev1', name: 'Dinner' } as EventPlan])) } },
        { provide: EventRequirementsRepository, useValue: { list: vi.fn().mockReturnValue(of([req])), update: updateReq } },
        { provide: ProductsRepository, useValue: { list: vi.fn().mockReturnValue(of([makeProduct('p1', 'Plastic'), makeProduct('p2', 'Ceramic')])) } },
        { provide: AiGateway, useValue: { runJson } },
      ],
    });

    const fixture = TestBed.createComponent(SustainabilityAdvisorPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance;

    await page.analyze();
    expect(page.result()?.alternatives[0]?.betterId).toBe('p2');

    page.pendingSwap.set(page.result()!.alternatives[0]);
    await page.confirmReplace();

    expect(updateReq).toHaveBeenCalledWith(
      'req1',
      expect.objectContaining({
        linkedItem: { type: 'product', id: 'p2', mode: 'rent' },
        status: 'linked',
      }),
    );
  });

  it('shows error state when loading fails', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
        { provide: EventsRepository, useValue: { list: vi.fn().mockReturnValue(throwError(() => new Error('offline'))) } },
        { provide: EventRequirementsRepository, useValue: { list: vi.fn().mockReturnValue(of([])) } },
        { provide: ProductsRepository, useValue: { list: vi.fn().mockReturnValue(of([])) } },
        { provide: AiGateway, useValue: { runJson: vi.fn() } },
      ],
    });

    const fixture = TestBed.createComponent(SustainabilityAdvisorPage);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.loadError()).toBe('We could not load events or catalog items. Please try again.');
  });
});
