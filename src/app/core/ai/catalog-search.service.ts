// OWNER: Wadea (wadea) — lets AI answers use REAL items. It searches the catalog through the repositories and
// removes every suggestion whose id does not exist, so the model can never invent a product, service or venue.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import { CateringRepository } from '@data/repositories/catering.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import type { AiItemType, AiSuggestedItem } from './ai.contract';

export interface CatalogHit {
  type: AiItemType;
  id: string;
  name: string;
}

const ALL_KINDS: AiItemType[] = ['product', 'service', 'venue', 'catering'];

/** What the four catalog repositories have in common (all we need here). */
interface CatalogRepository {
  list(params: Record<string, string | number | boolean>): Observable<Array<{ id: string; name: string }>>;
  get(id: string): Observable<unknown>;
}

@Injectable({ providedIn: 'root' })
export class CatalogSearch {
  private readonly products = inject(ProductsRepository);
  private readonly services = inject(ServicesRepository);
  private readonly venues = inject(VenuesRepository);
  private readonly catering = inject(CateringRepository);

  /** Finds published items whose data matches the words (a few per kind). A failing search gives an empty list. */
  async search(query: string, kinds: AiItemType[] = ALL_KINDS, limitPerKind = 3): Promise<CatalogHit[]> {
    const params = { search: query, status: 'published', limit: limitPerKind };
    const hits: CatalogHit[] = [];
    for (const kind of kinds) {
      try {
        const rows = await firstValueFrom(this.repositoryOf(kind).list(params));
        for (const row of rows) hits.push({ type: kind, id: row.id, name: row.name });
      } catch {
        // one failing collection must not break the others
      }
    }
    return hits;
  }

  /** True when the item exists in the catalog. */
  async exists(type: AiItemType, id: string): Promise<boolean> {
    try {
      await firstValueFrom(this.repositoryOf(type).get(id));
      return true;
    } catch {
      return false;
    }
  }

  /** Keeps only the suggestions that really exist. */
  async keepRealItems(items: AiSuggestedItem[]): Promise<AiSuggestedItem[]> {
    const checked = await Promise.all(items.map(async (item) => ((await this.exists(item.type, item.id)) ? item : null)));
    return checked.filter((item): item is AiSuggestedItem => item !== null);
  }

  private repositoryOf(kind: AiItemType): CatalogRepository {
    if (kind === 'product') return this.products;
    if (kind === 'service') return this.services;
    if (kind === 'venue') return this.venues;
    return this.catering;
  }
}
