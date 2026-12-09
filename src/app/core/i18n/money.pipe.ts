import { Pipe, inject } from '@angular/core';
import { I18nService, type Currency } from './i18n.service';

@Pipe({ name: 'money', pure: false })
export class MoneyPipe {
  private readonly i18n = inject(I18nService);
  transform(amount: number, source: Currency = 'JOD'): string {
    return this.i18n.formatMoney(amount, source);
  }
}
