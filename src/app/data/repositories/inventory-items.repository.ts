// GENERATED from team/entities/inventoryItems.json — DO NOT EDIT BY HAND.
// Owner: Sara Alrjoub (sara-alrjoub). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { InventoryItem } from '../models/inventory-item.model';

/** Read/write the "inventoryItems" collection:  private repo = inject(InventoryItemsRepository);  */
@Injectable({ providedIn: 'root' })
export class InventoryItemsRepository extends MockApiRepository<InventoryItem> {
  protected readonly collection = 'inventoryItems';
}
