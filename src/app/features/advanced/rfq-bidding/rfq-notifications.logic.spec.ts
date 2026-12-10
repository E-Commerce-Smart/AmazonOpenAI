import { describe, expect, it, vi } from 'vitest';
import { notifyAwardedCompanies } from './rfq-notifications.logic';

describe('RFQ award notifications', () => {
  it('sends one result per company owner and skips the actor', async () => {
    const notify = vi.fn().mockResolvedValue(true);
    await notifyAwardedCompanies(
      { notify },
      [{ companyId: 'winner' }, { companyId: 'loser' }, { companyId: 'loser' }, { companyId: 'actor' }],
      [
        { id: 'winner', ownerUserId: 'owner-1' },
        { id: 'loser', ownerUserId: 'owner-2' },
        { id: 'actor', ownerUserId: 'actor-1' },
      ],
      'winner',
      'actor-1',
      'Wedding equipment',
    );

    expect(notify).toHaveBeenCalledTimes(2);
    expect(notify).toHaveBeenCalledWith('owner-1', 'quote', 'Quote accepted', 'Your quote for Wedding equipment was accepted.', '/modules/rfq-bidding');
    expect(notify).toHaveBeenCalledWith('owner-2', 'quote', 'Quote rejected', 'The request Wedding equipment was awarded to another supplier.', '/modules/rfq-bidding');
  });

  it('finishes when saving a notification returns false', async () => {
    const notify = vi.fn().mockResolvedValue(false);
    await expect(notifyAwardedCompanies(
      { notify },
      [{ companyId: 'winner' }],
      [{ id: 'winner', ownerUserId: 'owner-1' }],
      'winner',
      'actor-1',
      'Event',
    )).resolves.toBeUndefined();
  });
});
