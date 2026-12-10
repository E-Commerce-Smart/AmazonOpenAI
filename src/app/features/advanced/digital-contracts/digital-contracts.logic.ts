// Module #24 Digital Contracts & Rental Deposits — the rules of the contract, in small pure functions (easy to test).
import type { Contract, NewContract } from '@data/models/contract.model';
import type { NewPayment } from '@data/models/payment.model';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import type { User } from '@data/models/user.model';

export type Side = 'customer' | 'company';
export type Phase = Contract['conditionReports'][number]['phase'];
export type DepositAction = 'release' | 'keep';

export const MIN_NOTES_LENGTH = 5;
export const MIN_REASON_LENGTH = 5;
export const MAX_PHOTOS = 6;
/** A drawn signature is a small PNG. A huge one is refused so the database stays small. */
export const MAX_SIGNATURE_LENGTH = 200_000;

export const CHECKLIST_ITEMS = ['Clean', 'No visible damage', 'All parts included', 'Works correctly'];

const DEFAULT_CANCELLATION_POLICY = 'Free cancellation until 48 hours before delivery. After that the deposit may be kept.';
const DEFAULT_PAYMENT_TERMS = 'The rental price is paid at checkout. The deposit is held until the equipment is returned and checked.';
const DEFAULT_LATE_FEE = 0;

export const PHASE_LABELS: Record<Phase, string> = {
  'before-delivery': 'Before delivery',
  'after-return': 'After return',
};

/** Which side of the contract the user is: the customer, or somebody of the company. Admins and others get null. */
export function sideOf(contract: Contract, user: User): Side | null {
  if (contract.customerId === user.id) return 'customer';
  if (user.companyId !== undefined && user.companyId === contract.companyId) return 'company';
  return null;
}

/** A signature stores the real user id. The customer's signature has the customer's id; any other signature is the company's. */
export function signedSides(contract: Contract): Side[] {
  const sides: Side[] = [];
  if (contract.signatures.some((signature) => signature.userId === contract.customerId)) sides.push('customer');
  if (contract.signatures.some((signature) => signature.userId !== contract.customerId)) sides.push('company');
  return sides;
}

/** A user can sign once for their side, while the contract is waiting for signatures. */
export function canSign(contract: Contract, user: User): boolean {
  const side = sideOf(contract, user);
  if (side === null) return false;
  if (contract.status !== 'draft' && contract.status !== 'awaiting-signature') return false;
  return !signedSides(contract).includes(side);
}

/** Both sides signed: the contract becomes active. */
export function statusAfterSigning(contract: Contract): Contract['status'] {
  return signedSides(contract).length === 2 ? 'active' : 'awaiting-signature';
}

export function isSignatureDataUrl(value: string): boolean {
  return value.startsWith('data:image/png;base64,') && value.length > 'data:image/png;base64,'.length && value.length <= MAX_SIGNATURE_LENGTH;
}

/** The first contract of a rental: terms from the product, deposit from the rental. */
export function buildContract(rental: Rental, product: Product | null): NewContract {
  const terms = product?.rentalTerms;
  return {
    kind: 'rental',
    rentalId: rental.id,
    customerId: rental.userId,
    companyId: rental.companyId,
    terms: {
      cancellationPolicy: terms?.cancellationPolicy ?? DEFAULT_CANCELLATION_POLICY,
      paymentTerms: DEFAULT_PAYMENT_TERMS,
      lateFeePerDay: terms?.lateFeePerDay ?? DEFAULT_LATE_FEE,
      notes: `Rental ${rental.rentalNo}: ${rental.quantity} × ${rental.product.name}, ${rental.startDate} to ${rental.endDate}.`,
    },
    deposit: { amount: rental.depositAmount, status: rental.depositAmount > 0 ? 'held' : 'none' },
    signatures: [],
    conditionReports: [],
    status: 'awaiting-signature',
  };
}

/** Rentals that can get a contract: no contract yet, and not cancelled or rejected. */
export function rentalsWithoutContract(rentals: Rental[]): Rental[] {
  return rentals.filter((rental) => !rental.contractId && rental.status !== 'cancelled' && rental.status !== 'rejected' && rental.status !== 'requested');
}

// ------------------------------------------------------------------ condition reports

export function hasReport(contract: Contract, phase: Phase): boolean {
  return contract.conditionReports.some((report) => report.phase === phase);
}

/** One report per phase; "after return" needs the "before delivery" report first; the contract must be signed. */
export function canRecordCondition(contract: Contract, user: User, phase: Phase): boolean {
  if (sideOf(contract, user) === null) return false;
  if (contract.status !== 'active') return false;
  if (hasReport(contract, phase)) return false;
  return phase === 'before-delivery' || hasReport(contract, 'before-delivery');
}

/** Turns one text field with a link on each line into a clean list. Returns an error text for a bad link. */
export function parsePhotoLinks(text: string): { links: string[]; error: string | null } {
  const links = text.split('\n').map((line) => line.trim()).filter((line) => line.length > 0);
  if (links.length > MAX_PHOTOS) return { links: [], error: `Add at most ${MAX_PHOTOS} photo links.` };
  const bad = links.find((link) => !/^https?:\/\/\S+$/.test(link));
  return bad ? { links: [], error: `"${bad}" is not a web link (it must start with https://).` } : { links, error: null };
}

/** The checklist and the notes become one text, so the report keeps both. */
export function buildReportNotes(checked: string[], notes: string): string {
  const lines = CHECKLIST_ITEMS.map((item) => `${checked.includes(item) ? '[x]' : '[ ]'} ${item}`);
  return `${lines.join('\n')}\nNotes: ${notes.trim()}`;
}

// ------------------------------------------------------------------ deposit

/** Only the company can decide, only while the money is held, and only after the "after return" report. */
export function canDecideDeposit(contract: Contract, user: User): boolean {
  return sideOf(contract, user) === 'company' && contract.deposit.status === 'held' && hasReport(contract, 'after-return');
}

export function reasonProblem(reason: string): string | null {
  return reason.trim().length < MIN_REASON_LENGTH ? `Write a reason of at least ${MIN_REASON_LENGTH} characters.` : null;
}

export function depositStatusAfter(action: DepositAction): Contract['deposit']['status'] {
  return action === 'release' ? 'released' : 'forfeited';
}

/** Releasing the deposit pays it back to the customer. The payment is MOCK (no real money). Keeping it creates no payment. */
export function buildDepositRefund(contract: Contract, rental: Rental | null, paidAtText: string): NewPayment {
  return {
    userId: contract.customerId,
    amount: contract.deposit.amount,
    currency: rental?.currency ?? 'JOD',
    method: 'wallet',
    status: 'refunded',
    mock: true,
    reference: `DEP-${contract.id}`,
    targets: contract.rentalId ? [{ type: 'rental', id: contract.rentalId }] : [],
    paidAt: paidAtText,
  };
}

/** The reason to keep the deposit is written in the contract notes, so both sides can read it later. */
export function notesWithDepositReason(contract: Contract, action: DepositAction, reason: string): string {
  const old = contract.terms.notes ?? '';
  const line = action === 'keep' ? `Deposit kept: ${reason.trim()}` : `Deposit released${reason.trim() ? `: ${reason.trim()}` : ''}`;
  return old.length > 0 ? `${old}\n${line}` : line;
}

/** After the deposit decision the contract is finished. */
export function statusAfterDeposit(contract: Contract): Contract['status'] {
  return contract.status === 'active' ? 'completed' : contract.status;
}

// ------------------------------------------------------------------ notifications (text only; the sending is in ContractNotifier)

/** Every contract notification opens the contract page. */
export function contractLink(contract: Contract): string {
  return `/modules/digital-contracts/${contract.id}`;
}

/** A new contract waits for the other side. A held deposit is told in the same message (one notification per event). */
export function contractCreatedMessage(contract: Contract): { title: string; body: string } {
  const deposit = contract.deposit.status === 'held' ? ` A deposit of ${contract.deposit.amount} will be held until the equipment is returned and checked.` : '';
  return { title: 'A contract waits for your signature', body: `Open the contract, read the terms and sign it.${deposit}` };
}

/** After a signature: the first one asks the other side to sign, the second one activates the contract. */
export function contractSignedMessage(status: Contract['status']): { title: string; body: string } {
  if (status === 'active') return { title: 'The contract is active', body: 'Both sides signed the contract.' };
  return { title: 'The other side signed the contract', body: 'Your signature is the last step to activate it.' };
}

/** What the customer reads after the company decides about the deposit. Keeping it needs a reason, releasing does not. */
export function depositDecisionMessage(contract: Contract, action: DepositAction, reason: string): { title: string; body: string } {
  if (action === 'release') {
    return { title: 'Your deposit was released', body: `Your deposit of ${contract.deposit.amount} is refunded. The contract is completed.` };
  }
  return { title: 'Your deposit was kept', body: `The company kept your deposit of ${contract.deposit.amount}. Reason: ${reason.trim()}` };
}
