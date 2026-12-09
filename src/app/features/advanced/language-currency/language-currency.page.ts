import { Component, inject } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { LanguageSwitcher } from './language-switcher.component';
import { CurrencySwitcher } from './currency-switcher.component';

@Component({
  selector: 'app-language-currency',
  imports: [LanguageSwitcher, CurrencySwitcher],
  templateUrl: './language-currency.page.html',
  styleUrl: './language-currency.page.scss',
})
export class LanguageCurrencyPage {
  readonly i18n = inject(I18nService);
}
