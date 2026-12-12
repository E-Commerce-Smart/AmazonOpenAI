// OWNER: Wadea (wadea) — the language and currency pickers of the navbar.
// They only change the two signals of I18nService (Taimaa's core/i18n), which also saves the choice on this device.
import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';

@Component({
  selector: 'app-header-preferences',
  template: `
    <div class="preferences" role="group" aria-label="Language and currency">
      <select aria-label="Language" title="Language" (change)="changeLanguage($event)">
        <option value="en" [selected]="i18n.language() === 'en'">EN</option>
        <option value="ar" [selected]="i18n.language() === 'ar'">AR</option>
      </select>
      <select aria-label="Currency" title="Currency" (change)="changeCurrency($event)">
        @for (code of i18n.currencies; track code) {
          <option [value]="code" [selected]="i18n.currency() === code">{{ code }}</option>
        }
      </select>
    </div>
  `,
  styles: `
    .preferences {
      display: flex;
      align-items: center;
      gap: 0.3rem;
    }
    select {
      min-block-size: 2.1rem;
      padding-inline: 0.7rem;
      border: 1px solid var(--shell-line, #4a3a48);
      border-radius: var(--radius-pill);
      background: transparent;
      color: var(--shell-soft, #faf5ee);
      font: inherit;
      font-size: var(--fs-sm);
      font-weight: 600;
      cursor: pointer;
    }
    select:hover {
      background: var(--shell-hover, rgb(255 255 255 / 0.1));
      color: var(--shell-ink, #faf5ee);
    }
    select:focus-visible {
      outline: 2px solid var(--shell-accent, var(--c-gold));
      outline-offset: 2px;
    }
    /* The opened list is drawn by the browser, so it gets a normal light look. */
    option {
      background: var(--c-bg);
      color: var(--c-text);
    }
  `,
})
export class HeaderPreferencesComponent {
  protected readonly i18n = inject(I18nService);

  protected changeLanguage(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.i18n.language.set(value === 'ar' ? 'ar' : 'en');
  }

  /** Only a currency of the list is accepted, so a changed page can never set a strange value. */
  protected changeCurrency(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const code = this.i18n.currencies.find((currency) => currency === value);
    if (code) this.i18n.currency.set(code);
  }
}
