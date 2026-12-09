import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';

@Component({
  selector: 'app-currency-switcher',
  template: `<label
    >Currency
    <select #currency [value]="i18n.currency()" (change)="change(currency.value)">
      @for (code of i18n.currencies; track code) {
        <option [value]="code">{{ code }}</option>
      }
    </select></label
  >`,
})
export class CurrencySwitcher {
  readonly i18n = inject(I18nService);
  change(value: string) {
    const code = this.i18n.currencies.find((code) => code === value);
    if (code) this.i18n.currency.set(code);
  }
}
