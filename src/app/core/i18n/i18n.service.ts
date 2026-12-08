// OWNER: Taimaa (taimaa) — language + currency. STARTING POINT: Taimaa adds translation dictionaries, a `t` pipe,
// a currency pipe, EN/AR switcher, RTL handling and exchange rates.
import { Injectable, computed, effect, signal } from '@angular/core';

export type Language = 'en' | 'ar';
export type Currency = 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly language = signal<Language>('en');
  readonly currency = signal<Currency>('JOD');
  readonly dir = computed(() => (this.language() === 'ar' ? 'rtl' : 'ltr'));

  constructor() {
    effect(() => {
      document.documentElement.lang = this.language();
      document.documentElement.dir = this.dir();
    });
  }

  /** Placeholder: returns the key. Taimaa wires the dictionaries. */
  t(key: string): string { return key; }

  /** Placeholder: no conversion yet. Taimaa adds rates. Amounts in the database are in each record's own currency (JOD default). */
  formatMoney(amount: number, currency: Currency = this.currency()): string {
    return new Intl.NumberFormat(this.language(), { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount);
  }
}
