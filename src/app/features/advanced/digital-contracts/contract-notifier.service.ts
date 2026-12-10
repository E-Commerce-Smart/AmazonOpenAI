// Module #24 — tells the people of a contract about what happened, through NotificationService.notify().
// notify() never throws, so a missing notification never breaks the contract. A person is never told about their own action.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '@core/notifications';
import type { Contract } from '@data/models/contract.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import {
  contractCreatedMessage,
  contractLink,
  contractSignedMessage,
  depositDecisionMessage,
  type DepositAction,
  type Side,
} from './digital-contracts.logic';

@Injectable({ providedIn: 'root' })
export class ContractNotifier {
  private readonly notifications = inject(NotificationService);
  private readonly companiesRepository = inject(CompaniesRepository);

  /** A new contract: the other side is asked to sign it. */
  async contractCreated(contract: Contract, actorSide: Side | null, actorId: string): Promise<void> {
    const message = contractCreatedMessage(contract);
    await this.tellOtherSide(contract, actorSide, actorId, message);
  }

  /** A signature was saved: `contract` is the contract after signing (with the new signature and status). */
  async contractSigned(contract: Contract, signerSide: Side | null, signerId: string): Promise<void> {
    const message = contractSignedMessage(contract.status);
    await this.tellOtherSide(contract, signerSide, signerId, message);
  }

  /** The company released or kept the deposit: the customer is told (type "payment"). */
  async depositDecided(contract: Contract, action: DepositAction, reason: string, actorId: string): Promise<void> {
    if (contract.customerId === actorId) return;
    const message = depositDecisionMessage(contract, action, reason);
    await this.notifications.notify(contract.customerId, 'payment', message.title, message.body, contractLink(contract));
  }

  private async tellOtherSide(contract: Contract, actorSide: Side | null, actorId: string, message: { title: string; body: string }): Promise<void> {
    if (actorSide === null) return;
    const recipientId = await this.otherSideUserId(contract, actorSide);
    if (recipientId === null || recipientId === actorId) return;
    await this.notifications.notify(recipientId, 'system', message.title, message.body, contractLink(contract));
  }

  /** The customer for a company action; the company owner for a customer action (the contract only knows the company id). */
  private async otherSideUserId(contract: Contract, actorSide: Side): Promise<string | null> {
    if (actorSide === 'company') return contract.customerId;
    try {
      return (await firstValueFrom(this.companiesRepository.get(contract.companyId))).ownerUserId;
    } catch {
      return null; // without the owner nobody can be told; the contract itself is already saved
    }
  }
}
