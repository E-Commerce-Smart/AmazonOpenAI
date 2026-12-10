// OWNER: Eyad (eyad) — the notifications that sign-up sends: a welcome for the new account, and an alert for every admin
// when a company or provider waits for approval. It only uses NotificationService.notify() (Wadea), as the team guide says.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '@core/notifications';
import type { User } from '@data/models/user.model';
import { UsersRepository } from '@data/repositories/users.repository';
import { WAITING_FOR_APPROVAL_LINK, needsApproval, waitingForApprovalText, welcomeText } from './register-notifications.logic';

@Injectable({ providedIn: 'root' })
export class RegisterNotificationsService {
  private readonly notifications = inject(NotificationService);
  private readonly users = inject(UsersRepository);

  /** Sends what sign-up needs to send. It never throws: a missing notification must not break the sign-up. */
  async afterSignUp(newUser: User): Promise<void> {
    const text = welcomeText(newUser);
    await this.notifications.notify(newUser.id, 'system', text.title, text.body, '/');
    if (needsApproval(newUser)) await this.tellAdmins(newUser);
  }

  private async tellAdmins(newUser: User): Promise<void> {
    const text = waitingForApprovalText(newUser);
    for (const admin of await this.findAdmins()) {
      await this.notifications.notify(admin.id, 'system', text.title, text.body, WAITING_FOR_APPROVAL_LINK);
    }
  }

  private async findAdmins(): Promise<User[]> {
    try {
      return (await firstValueFrom(this.users.list({ role: 'admin' }))) ?? [];
    } catch {
      return []; // the sign-up is already saved: without the list nobody is alerted, but nothing breaks
    }
  }
}
