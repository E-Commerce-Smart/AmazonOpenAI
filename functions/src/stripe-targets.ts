// OWNER: Eyad (eyad) — reads an order or a rental from the database row and says what Stripe must charge for it.
import type { PayableType } from './stripe-rules';

/** What the server needs to know about one thing to pay. The amount always comes from the database, never from the browser. */
export interface PayableItem {
  type: PayableType;
  id: string;
  userId: string;
  /** Shown on the Stripe page, e.g. "Order ORD-1". */
  label: string;
  /** In the currency of the row (an order: its total; a rental: its deposit). */
  amount: number;
  currency: string;
  /** False when it was already paid or is not in a state that can be paid. */
  isPayable: boolean;
  /** The payment that already settled it. Empty = none yet. */
  paymentId: string;
}

type Row = Record<string, unknown>;

function asRow(value: unknown): Row | null {
  return typeof value === 'object' && value !== null ? (value as Row) : null;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function numberOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** An order is paid when it is "pending" and has no payment yet. */
function orderToItem(id: string, row: Row): PayableItem {
  const totals = asRow(row['totals']) ?? {};
  return {
    type: 'order',
    id,
    userId: text(row['userId']),
    label: `Order ${text(row['orderNo']) || id}`,
    amount: numberOrZero(totals['total']),
    currency: text(totals['currency']),
    isPayable: row['status'] === 'pending' && !row['paymentId'],
    paymentId: text(row['paymentId']),
  };
}

/** A rental only pays its refundable DEPOSIT now (the rent is settled with the seller), like the mock payment does. */
function rentalToItem(id: string, row: Row): PayableItem {
  return {
    type: 'rental',
    id,
    userId: text(row['userId']),
    label: `Rental deposit ${text(row['rentalNo']) || id}`,
    amount: numberOrZero(row['depositAmount']),
    currency: text(row['currency']),
    isPayable: (row['status'] === 'requested' || row['status'] === 'approved') && !row['paymentId'],
    paymentId: text(row['paymentId']),
  };
}

/** Turns a database row into a PayableItem. `null` when the row does not exist. */
export function toPayableItem(type: PayableType, id: string, value: unknown): PayableItem | null {
  const row = asRow(value);
  if (!row) return null;
  return type === 'order' ? orderToItem(id, row) : rentalToItem(id, row);
}

/**
 * The fields to write when the payment is confirmed.
 * An order becomes "confirmed" (same as the mock payment does). A rental keeps its status: the seller still approves it.
 * Returns `null` when the row already has a payment (a repeated webhook must change nothing).
 */
export function changesAfterPayment(type: PayableType, value: unknown, paymentId: string, userId: string, nowIso: string): Row | null {
  const row = asRow(value);
  if (!row || row['paymentId']) return null;
  if (type === 'rental') return { paymentId, updatedAt: nowIso };

  const history = Array.isArray(row['statusHistory']) ? (row['statusHistory'] as unknown[]) : [];
  return {
    status: 'confirmed',
    paymentId,
    statusHistory: [...history, { status: 'confirmed', at: nowIso, byUserId: userId }],
    updatedAt: nowIso,
  };
}
