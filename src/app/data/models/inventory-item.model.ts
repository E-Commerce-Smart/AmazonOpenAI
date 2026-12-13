/** Tracked equipment unit — One physical unit (QR/barcode) of a product, for smart inventory tracking. */
export interface InventoryItem {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  companyId: string;
  productId: string;
  code: string; // value printed in the QR/barcode
  serialNumber?: string;
  location: string;
  condition: 'new' | 'good' | 'fair' | 'damaged' | 'needs-repair';
  status: 'available' | 'reserved' | 'rented' | 'maintenance' | 'lost';
  currentRentalId?: string;
  history: Array<{
    at: string;
    action: 'handover' | 'return' | 'maintenance' | 'inspection' | 'move';
    byUserId: string;
    notes?: string;
  }>;
}

/** Payload for creating a InventoryItem (id and timestamps are added for you). */
export type NewInventoryItem = Omit<InventoryItem, 'id' | 'createdAt' | 'updatedAt'>;
