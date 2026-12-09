// Module #11 AI Equipment Condition Checker — reads the inventory of the company and saves a confirmed inspection
// (repositories only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { InventoryItem } from '@data/models/inventory-item.model';
import type { Product } from '@data/models/product.model';
import { InventoryItemsRepository } from '@data/repositories/inventory-items.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { inspectionChanges, type Condition, type HistoryEntry } from './condition-checker.logic';

export interface Inventory {
  items: InventoryItem[];
  products: Product[];
}

@Injectable({ providedIn: 'root' })
export class ConditionCheckerService {
  private readonly inventoryItems = inject(InventoryItemsRepository);
  private readonly products = inject(ProductsRepository);

  /** The tracked units of the company and its products (to show their names). */
  async loadInventory(companyId: string): Promise<Inventory> {
    const items = (await firstValueFrom(this.inventoryItems.list({ companyId }))) ?? [];
    const products = (await firstValueFrom(this.products.list({ companyId }))) ?? [];
    return { items, products };
  }

  /** Saves the confirmed rating and adds the history line. Only called after the company confirmed. */
  async saveInspection(item: InventoryItem, rating: Condition, entry: HistoryEntry): Promise<InventoryItem> {
    const changes = inspectionChanges(item, rating, entry);
    await firstValueFrom(this.inventoryItems.update(item.id, changes));
    return { ...item, ...changes };
  }
}
