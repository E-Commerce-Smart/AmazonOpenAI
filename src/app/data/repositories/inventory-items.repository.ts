import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { InventoryItem } from '../models/inventory-item.model';

/** Read/write the "inventoryItems" collection:  private repo = inject(InventoryItemsRepository);  */
@Injectable({ providedIn: 'root' })
export class InventoryItemsRepository extends MockApiRepository<InventoryItem> {
  protected readonly collection = 'inventoryItems';
}
