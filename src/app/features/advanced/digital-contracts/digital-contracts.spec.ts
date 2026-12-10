// Tests of module #24 Digital Contracts & Rental Deposits.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { Contract } from '@data/models/contract.model';
import type { Rental } from '@data/models/rental.model';
import type { User } from '@data/models/user.model';
import { ContractsRepository } from '@data/repositories/contracts.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { ContractNotifier } from './contract-notifier.service';
import { ContractDetailsPage } from './contract-details.page';
import {
  buildContract,
  buildDepositRefund,
  buildReportNotes,
  canDecideDeposit,
  canRecordCondition,
  canSign,
  contractCreatedMessage,
  contractLink,
  contractSignedMessage,
  depositDecisionMessage,
  isSignatureDataUrl,
  parsePhotoLinks,
  reasonProblem,
  rentalsWithoutContract,
  sideOf,
  signedSides,
  statusAfterSigning,
} from './digital-contracts.logic';
import { DigitalContractsPage } from './digital-contracts.page';

const CUSTOMER = { id: 'u1', role: 'customer' } as unknown as User;
const SELLER = { id: 'u2', role: 'company', companyId: 'c1' } as unknown as User;
const STRANGER = { id: 'u3', role: 'customer' } as unknown as User;
const PNG = 'data:image/png;base64,AAAA';

function makeContract(changes: Partial<Contract> = {}): Contract {
  return {
    id: 'contract-123456',
    createdAt: '',
    updatedAt: '',
    kind: 'rental',
    rentalId: 'r1',
    customerId: 'u1',
    companyId: 'c1',
    terms: { cancellationPolicy: 'Free for 48h', paymentTerms: 'At checkout', lateFeePerDay: 5 },
    deposit: { amount: 50, status: 'held' },
    signatures: [],
    conditionReports: [],
    status: 'awaiting-signature',
    ...changes,
  };
}

const SIGNED_BY_CUSTOMER = { userId: 'u1', signedAt: '2026-01-01T00:00:00Z', signatureDataUrl: PNG };
const SIGNED_BY_SELLER = { userId: 'u2', signedAt: '2026-01-01T00:00:00Z', signatureDataUrl: PNG };
const REPORT = (phase: 'before-delivery' | 'after-return') => ({ phase, notes: 'ok', photos: [], checkedByUserId: 'u2', checkedAt: '2026-01-02T00:00:00Z' });

const RENTAL = { id: 'r1', rentalNo: 'R-1', userId: 'u1', companyId: 'c1', productId: 'p1', product: { name: 'Chairs', imageUrl: '' }, quantity: 10, startDate: '2026-05-01', endDate: '2026-05-03', depositAmount: 50, currency: 'USD', status: 'approved' } as unknown as Rental;

describe('digital-contracts logic', () => {
  it('tells which side the user is on', () => {
    expect(sideOf(makeContract(), CUSTOMER)).toBe('customer');
    expect(sideOf(makeContract(), SELLER)).toBe('company');
    expect(sideOf(makeContract(), STRANGER)).toBeNull();
  });

  it('lets each side sign once and activates the contract after both', () => {
    const open = makeContract();
    expect(canSign(open, CUSTOMER)).toBe(true);
    expect(canSign(open, STRANGER)).toBe(false);

    const customerSigned = makeContract({ signatures: [SIGNED_BY_CUSTOMER] });
    expect(canSign(customerSigned, CUSTOMER)).toBe(false);
    expect(canSign(customerSigned, SELLER)).toBe(true);
    expect(statusAfterSigning(customerSigned)).toBe('awaiting-signature');

    const both = makeContract({ signatures: [SIGNED_BY_CUSTOMER, SIGNED_BY_SELLER] });
    expect(signedSides(both)).toEqual(['customer', 'company']);
    expect(statusAfterSigning(both)).toBe('active');
    expect(canSign(makeContract({ status: 'cancelled' }), CUSTOMER)).toBe(false);
  });

  it('accepts only a small PNG as a signature', () => {
    expect(isSignatureDataUrl(PNG)).toBe(true);
    expect(isSignatureDataUrl('data:image/png;base64,')).toBe(false);
    expect(isSignatureDataUrl('hello')).toBe(false);
    expect(isSignatureDataUrl(`data:image/png;base64,${'A'.repeat(300_000)}`)).toBe(false);
  });

  it('builds a contract from a rental with a held deposit', () => {
    const contract = buildContract(RENTAL, null);
    expect(contract.deposit).toEqual({ amount: 50, status: 'held' });
    expect(contract.status).toBe('awaiting-signature');
    expect(contract.terms.notes).toContain('R-1');
    expect(buildContract({ ...RENTAL, depositAmount: 0 }, null).deposit.status).toBe('none');
  });

  it('offers a contract only to rentals that have none and are not cancelled', () => {
    const list = [RENTAL, { ...RENTAL, id: 'r2', contractId: 'x' }, { ...RENTAL, id: 'r3', status: 'cancelled' }, { ...RENTAL, id: 'r4', status: 'requested' }] as Rental[];
    expect(rentalsWithoutContract(list).map((rental) => rental.id)).toEqual(['r1']);
  });

  it('records the "after return" report only after the "before delivery" report', () => {
    const active = makeContract({ status: 'active' });
    expect(canRecordCondition(active, SELLER, 'before-delivery')).toBe(true);
    expect(canRecordCondition(active, SELLER, 'after-return')).toBe(false);
    const withBefore = makeContract({ status: 'active', conditionReports: [REPORT('before-delivery')] });
    expect(canRecordCondition(withBefore, SELLER, 'after-return')).toBe(true);
    expect(canRecordCondition(withBefore, SELLER, 'before-delivery')).toBe(false);
    expect(canRecordCondition(makeContract(), SELLER, 'before-delivery')).toBe(false);
    expect(canRecordCondition(active, STRANGER, 'before-delivery')).toBe(false);
  });

  it('checks the photo links', () => {
    expect(parsePhotoLinks('')).toEqual({ links: [], error: null });
    expect(parsePhotoLinks('https://a.com/1.png\n https://a.com/2.png ').links).toHaveLength(2);
    expect(parsePhotoLinks('javascript:alert(1)').error).toContain('not a web link');
    expect(parsePhotoLinks(Array.from({ length: 7 }, (_, index) => `https://a.com/${index}`).join('\n')).error).toContain('at most');
  });

  it('keeps the checklist and the notes in one text', () => {
    const text = buildReportNotes(['Clean'], ' Small scratch ');
    expect(text).toContain('[x] Clean');
    expect(text).toContain('[ ] No visible damage');
    expect(text).toContain('Notes: Small scratch');
  });

  it('lets only the company decide about a held deposit after the return report', () => {
    const ready = makeContract({ status: 'active', conditionReports: [REPORT('before-delivery'), REPORT('after-return')] });
    expect(canDecideDeposit(ready, SELLER)).toBe(true);
    expect(canDecideDeposit(ready, CUSTOMER)).toBe(false);
    expect(canDecideDeposit(makeContract({ status: 'active' }), SELLER)).toBe(false);
    expect(canDecideDeposit({ ...ready, deposit: { amount: 50, status: 'released' } }, SELLER)).toBe(false);
  });

  it('needs a real reason to keep the deposit', () => {
    expect(reasonProblem('no')).toContain('at least');
    expect(reasonProblem('Broken leg on a chair')).toBeNull();
  });

  it('writes the contract notification texts and the link', () => {
    expect(contractLink(makeContract())).toBe('/modules/digital-contracts/contract-123456');
    expect(contractCreatedMessage(makeContract()).body).toContain('deposit of 50');
    expect(contractCreatedMessage(makeContract({ deposit: { amount: 0, status: 'none' } })).body).not.toContain('deposit');
    expect(contractSignedMessage('active').title).toBe('The contract is active');
    expect(contractSignedMessage('awaiting-signature').title).toBe('The other side signed the contract');
    expect(depositDecisionMessage(makeContract(), 'release', '').title).toBe('Your deposit was released');
    expect(depositDecisionMessage(makeContract(), 'keep', ' Broken chairs ').body).toContain('Reason: Broken chairs');
  });

  it('builds a mock refund payment for the customer', () => {
    const payment = buildDepositRefund(makeContract(), RENTAL, '2026-01-05T00:00:00Z');
    expect(payment).toMatchObject({ userId: 'u1', amount: 50, currency: 'USD', mock: true, status: 'refunded' });
    expect(payment.targets).toEqual([{ type: 'rental', id: 'r1' }]);
  });
});

interface Setup {
  user?: User;
  contract?: Contract;
  getFails?: boolean;
  updateFails?: boolean;
  paymentFails?: boolean;
}

async function createDetails(setup: Setup = {}) {
  const contract = setup.contract ?? makeContract();
  const update = vi.fn().mockImplementation(() => (setup.updateFails ? throwError(() => new Error('offline')) : of({})));
  const createPayment = vi.fn().mockImplementation(() => (setup.paymentFails ? throwError(() => new Error('offline')) : of({})));
  const notifier = { contractSigned: vi.fn().mockResolvedValue(undefined), depositDecided: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => contract.id } } } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => setup.user ?? CUSTOMER } },
      { provide: ContractsRepository, useValue: { get: () => (setup.getFails ? throwError(() => new Error('offline')) : of(contract)), update } },
      { provide: RentalsRepository, useValue: { get: () => of(RENTAL) } },
      { provide: PaymentsRepository, useValue: { create: createPayment } },
      { provide: ContractNotifier, useValue: notifier },
    ],
  });
  const fixture = TestBed.createComponent(ContractDetailsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, update, createPayment, notifier, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('ContractDetailsPage', () => {
  it('shows the terms and the deposit', async () => {
    const { text } = await createDetails();
    expect(text()).toContain('Free for 48h');
    expect(text()).toContain('Deposit');
  });

  it('shows the error state when the contract cannot be loaded', async () => {
    const { text } = await createDetails({ getFails: true });
    expect(text()).toContain('We could not load the contract.');
  });

  it('refuses a user who is not part of the contract', async () => {
    const { text } = await createDetails({ user: STRANGER });
    expect(text()).toContain('You are not part of this contract.');
  });

  it('stores the signature with the time and the user id, and the second signature activates the contract', async () => {
    const { page, update } = await createDetails({ contract: makeContract({ signatures: [SIGNED_BY_SELLER] }) });
    await page.sign(PNG);
    const changes = update.mock.calls[0][1] as Pick<Contract, 'signatures' | 'status'>;
    expect(changes.signatures[1]).toMatchObject({ userId: 'u1', signatureDataUrl: PNG });
    expect(changes.signatures[1].signedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(changes.status).toBe('active');
  });

  it('tells the notifier about the new signature after it is saved', async () => {
    const { page, notifier } = await createDetails({ contract: makeContract({ signatures: [SIGNED_BY_SELLER] }) });
    await page.sign(PNG);
    expect(notifier.contractSigned).toHaveBeenCalledTimes(1);
    const [saved, side, signerId] = notifier.contractSigned.mock.calls[0];
    expect(saved.status).toBe('active');
    expect(side).toBe('customer');
    expect(signerId).toBe('u1');
  });

  it('does not store a bad signature', async () => {
    const { page, update, notifier } = await createDetails();
    await page.sign('not-a-png');
    expect(update).not.toHaveBeenCalled();
    expect(notifier.contractSigned).not.toHaveBeenCalled();
    expect(page.noticeError()).toContain('not valid');
  });

  it('shows an error when saving the signature fails', async () => {
    const { page, notifier } = await createDetails({ updateFails: true });
    await page.sign(PNG);
    expect(page.noticeError()).toContain('We could not save the change.');
    expect(notifier.contractSigned).not.toHaveBeenCalled();
  });

  it('does not save a condition report without notes', async () => {
    const { page, update } = await createDetails({ user: SELLER, contract: makeContract({ status: 'active' }) });
    page.startReport('before-delivery');
    await page.saveReport();
    expect(update).not.toHaveBeenCalled();
    expect(page.notesControl.touched).toBe(true);
  });

  it('saves a condition report with the checklist and the photos', async () => {
    const { page, update } = await createDetails({ user: SELLER, contract: makeContract({ status: 'active' }) });
    page.startReport('before-delivery');
    page.toggleItem('Clean');
    page.notesControl.setValue('Small scratch on one chair');
    page.photosControl.setValue('https://a.com/1.png');
    await page.saveReport();
    const report = (update.mock.calls[0][1] as Pick<Contract, 'conditionReports'>).conditionReports[0];
    expect(report).toMatchObject({ phase: 'before-delivery', photos: ['https://a.com/1.png'], checkedByUserId: 'u2' });
    expect(report.notes).toContain('[x] Clean');
  });

  it('rejects a photo that is not a web link', async () => {
    const { page, update } = await createDetails({ user: SELLER, contract: makeContract({ status: 'active' }) });
    page.startReport('before-delivery');
    page.notesControl.setValue('Looks fine');
    page.photosControl.setValue('javascript:alert(1)');
    await page.saveReport();
    expect(update).not.toHaveBeenCalled();
    expect(page.photosError()).toContain('not a web link');
  });

  const READY = makeContract({ status: 'active', signatures: [SIGNED_BY_CUSTOMER, SIGNED_BY_SELLER], conditionReports: [REPORT('before-delivery'), REPORT('after-return')] });

  it('releases the deposit and creates a refund payment', async () => {
    const { page, update, createPayment, notifier } = await createDetails({ user: SELLER, contract: READY });
    await page.confirmRelease();
    expect(notifier.depositDecided).toHaveBeenCalledTimes(1);
    expect(notifier.depositDecided.mock.calls[0].slice(1)).toEqual(['release', '', 'u2']);
    expect(createPayment).toHaveBeenCalledTimes(1);
    expect(createPayment.mock.calls[0][0]).toMatchObject({ amount: 50, mock: true });
    expect((update.mock.calls[0][1] as Pick<Contract, 'deposit'>).deposit.status).toBe('released');
  });

  it('keeps the deposit as it was when the refund payment fails', async () => {
    const { page, update, notifier } = await createDetails({ user: SELLER, contract: READY, paymentFails: true });
    await page.confirmRelease();
    expect(update).not.toHaveBeenCalled();
    expect(notifier.depositDecided).not.toHaveBeenCalled();
    expect(page.noticeError()).toContain('We could not save the change.');
  });

  it('keeps the deposit only with a reason, and creates no payment', async () => {
    const { page, update, createPayment, notifier } = await createDetails({ user: SELLER, contract: READY });
    page.startKeep();
    page.reasonControl.setValue('no');
    await page.confirmKeep();
    expect(update).not.toHaveBeenCalled();
    expect(notifier.depositDecided).not.toHaveBeenCalled();
    expect(page.reasonError()).toContain('at least');

    page.reasonControl.setValue('Two chairs were broken');
    await page.confirmKeep();
    const changes = update.mock.calls[0][1] as Pick<Contract, 'deposit' | 'terms'>;
    expect(changes.deposit.status).toBe('forfeited');
    expect(changes.terms.notes).toContain('Two chairs were broken');
    expect(createPayment).not.toHaveBeenCalled();
    expect(notifier.depositDecided).toHaveBeenCalledTimes(1);
    expect(notifier.depositDecided.mock.calls[0].slice(1)).toEqual(['keep', 'Two chairs were broken', 'u2']);
  });

  it('submits the keep-deposit and condition forms from the screen without reloading the page', async () => {
    const { page, fixture, update } = await createDetails({ user: SELLER, contract: READY });
    page.startKeep();
    page.startReport('before-delivery');
    fixture.detectChanges();
    page.reasonControl.setValue('Two chairs were broken');
    page.notesControl.setValue('Small scratch on one chair');

    const forms = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('form'));
    expect(forms).toHaveLength(2);
    for (const form of forms) {
      const submit = new Event('submit', { cancelable: true });
      form.dispatchEvent(submit);
      expect(submit.defaultPrevented).toBe(true); // otherwise the browser reloads the page
    }
    await fixture.whenStable();
    expect(update).toHaveBeenCalled();
  });

  it('does not let the customer decide about the deposit', async () => {
    const { page, update, createPayment } = await createDetails({ user: CUSTOMER, contract: READY });
    await page.confirmRelease();
    expect(update).not.toHaveBeenCalled();
    expect(createPayment).not.toHaveBeenCalled();
  });
});

async function createList(options: { contractsResult?: unknown; createFails?: boolean } = {}) {
  const create = vi.fn().mockImplementation(() => (options.createFails ? throwError(() => new Error('offline')) : of({ ...makeContract(), id: 'new1' })));
  const notifier = { contractCreated: vi.fn().mockResolvedValue(undefined) };
  const rentalUpdate = vi.fn().mockReturnValue(of({}));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => CUSTOMER } },
      { provide: ContractsRepository, useValue: { list: () => options.contractsResult ?? of([makeContract()]), create } },
      { provide: RentalsRepository, useValue: { list: () => of([RENTAL]), update: rentalUpdate } },
      { provide: ProductsRepository, useValue: { get: () => of({ id: 'p1' }) } },
      { provide: ContractNotifier, useValue: notifier },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(DigitalContractsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, create, rentalUpdate, navigate, notifier, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('DigitalContractsPage', () => {
  it('lists the contracts and the rentals without a contract', async () => {
    const { text } = await createList();
    expect(text()).toContain('My contracts');
    expect(text()).toContain('Rentals without a contract');
    expect(text()).toContain('0/2 signed');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createList({ contractsResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load your contracts.');
  });

  it('creates a contract, links it to the rental and opens it', async () => {
    const { page, create, rentalUpdate, navigate } = await createList();
    await page.createContract(RENTAL);
    expect(create.mock.calls[0][0]).toMatchObject({ rentalId: 'r1', customerId: 'u1', status: 'awaiting-signature' });
    expect(rentalUpdate).toHaveBeenCalledWith('r1', { contractId: 'new1' });
    expect(navigate).toHaveBeenCalled();
  });

  it('tells the notifier about the new contract with the side of the creator', async () => {
    const { page, notifier } = await createList();
    await page.createContract(RENTAL);
    expect(notifier.contractCreated).toHaveBeenCalledTimes(1);
    const [created, side, creatorId] = notifier.contractCreated.mock.calls[0];
    expect(created.id).toBe('new1');
    expect(side).toBe('customer');
    expect(creatorId).toBe('u1');
  });

  it('shows an error when the contract cannot be created', async () => {
    const { page, notifier } = await createList({ createFails: true });
    await page.createContract(RENTAL);
    expect(page.problem()).toContain('We could not create the contract.');
    expect(notifier.contractCreated).not.toHaveBeenCalled();
  });
});
