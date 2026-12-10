// Tests of ContractNotifier: who is told about what, and never the person who did the action.
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { NotificationService } from '@core/notifications';
import type { Contract } from '@data/models/contract.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ContractNotifier } from './contract-notifier.service';

const CONTRACT = {
  id: 'k1',
  customerId: 'customer-1',
  companyId: 'c1',
  deposit: { amount: 50, status: 'held' },
  signatures: [],
  conditionReports: [],
  status: 'awaiting-signature',
} as unknown as Contract;

function createNotifier(options: { ownerLookupFails?: boolean } = {}) {
  const notify = vi.fn().mockResolvedValue(true);
  const getCompany = vi.fn().mockImplementation(() => (options.ownerLookupFails ? throwError(() => new Error('offline')) : of({ id: 'c1', ownerUserId: 'owner-1' })));
  TestBed.configureTestingModule({
    providers: [
      { provide: NotificationService, useValue: { notify } },
      { provide: CompaniesRepository, useValue: { get: getCompany } },
    ],
  });
  return { notifier: TestBed.inject(ContractNotifier), notify, getCompany };
}

describe('ContractNotifier', () => {
  it('tells the company owner when the customer creates a contract', async () => {
    const { notifier, notify } = createNotifier();
    await notifier.contractCreated(CONTRACT, 'customer', 'customer-1');
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('owner-1', 'system', 'A contract waits for your signature', expect.stringContaining('deposit of 50'), '/modules/digital-contracts/k1');
  });

  it('tells the customer when the company creates a contract', async () => {
    const { notifier, notify, getCompany } = createNotifier();
    await notifier.contractCreated(CONTRACT, 'company', 'staff-1');
    expect(notify).toHaveBeenCalledWith('customer-1', 'system', 'A contract waits for your signature', expect.any(String), '/modules/digital-contracts/k1');
    expect(getCompany).not.toHaveBeenCalled(); // the customer id is already in the contract
  });

  it('tells the other side after a first signature and after the contract becomes active', async () => {
    const { notifier, notify } = createNotifier();
    await notifier.contractSigned({ ...CONTRACT, status: 'awaiting-signature' }, 'company', 'staff-1');
    expect(notify.mock.calls[0].slice(0, 3)).toEqual(['customer-1', 'system', 'The other side signed the contract']);

    await notifier.contractSigned({ ...CONTRACT, status: 'active' }, 'customer', 'customer-1');
    expect(notify.mock.calls[1].slice(0, 3)).toEqual(['owner-1', 'system', 'The contract is active']);
  });

  it('does not tell a person about their own action', async () => {
    const { notifier, notify } = createNotifier();
    await notifier.contractSigned(CONTRACT, 'customer', 'owner-1'); // the owner is also the signer
    await notifier.contractCreated(CONTRACT, 'company', 'customer-1');
    expect(notify).not.toHaveBeenCalled();
  });

  it('tells nobody when the side of the actor is unknown (for example an admin)', async () => {
    const { notifier, notify } = createNotifier();
    await notifier.contractCreated(CONTRACT, null, 'admin-1');
    expect(notify).not.toHaveBeenCalled();
  });

  it('does nothing and does not fail when the company owner cannot be found', async () => {
    const { notifier, notify } = createNotifier({ ownerLookupFails: true });
    await expect(notifier.contractCreated(CONTRACT, 'customer', 'customer-1')).resolves.toBeUndefined();
    expect(notify).not.toHaveBeenCalled();
  });

  it('tells the customer about the deposit decision as a payment notification', async () => {
    const { notifier, notify } = createNotifier();
    await notifier.depositDecided(CONTRACT, 'keep', 'Two chairs were broken', 'staff-1');
    expect(notify).toHaveBeenCalledWith('customer-1', 'payment', 'Your deposit was kept', expect.stringContaining('Two chairs were broken'), '/modules/digital-contracts/k1');

    await notifier.depositDecided(CONTRACT, 'release', '', 'staff-1');
    expect(notify.mock.calls[1].slice(0, 3)).toEqual(['customer-1', 'payment', 'Your deposit was released']);
  });

  it('does not tell the customer about a deposit decision that the customer made', async () => {
    const { notifier, notify } = createNotifier();
    await notifier.depositDecided(CONTRACT, 'release', '', 'customer-1');
    expect(notify).not.toHaveBeenCalled();
  });
});
