import type { NotificationService } from '@core/notifications';
import type { Company } from '@data/models/company.model';
import type { Quote } from '@data/models/quote.model';

export async function notifyAwardedCompanies(
  notifications: Pick<NotificationService, 'notify'>,
  quotes: Pick<Quote, 'companyId'>[],
  companies: Pick<Company, 'id' | 'ownerUserId'>[],
  winningCompanyId: string,
  actorId: string | undefined,
  requestTitle: string,
): Promise<void> {
  const notifiedOwners = new Set<string>();
  for (const quote of quotes) {
    const company = companies.find((item) => item.id === quote.companyId);
    const ownerId = company?.ownerUserId;
    if (!ownerId || ownerId === actorId || notifiedOwners.has(ownerId)) continue;

    const accepted = quote.companyId === winningCompanyId;
    await notifications.notify(
      ownerId,
      'quote',
      accepted ? 'Quote accepted' : 'Quote rejected',
      accepted
        ? `Your quote for ${requestTitle} was accepted.`
        : `The request ${requestTitle} was awarded to another supplier.`,
      '/modules/rfq-bidding',
    );
    notifiedOwners.add(ownerId);
  }
}
