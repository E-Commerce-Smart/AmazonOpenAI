import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export type Language = 'en' | 'ar';
export type Currency = 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';

// Sample units per JOD for the local preview. These are not live market rates.
const rates: Record<Currency, number> = { JOD: 1, USD: 1.41, EUR: 1.3, SAR: 5.29, AED: 5.18 };
const translations: Record<string, Record<Language, string>> = {
  'hero.title.lineOne': { en: 'Every event.', ar: 'لكل مناسبة.' },
  'hero.title.lineTwoLead': { en: 'One', ar: 'سوق' },
  'hero.title.emphasis': { en: 'connected', ar: 'مترابط' },
  'hero.title.lineThree': { en: 'marketplace.', ar: 'واحد.' },
  'hero.description': {
    en: 'Discover, compare, buy, rent and book event essentials in one place.',
    ar: 'اكتشف وقارن واشترِ واستأجر واحجز مستلزمات مناسبتك من مكان واحد.',
  },
  'search.label': {
    en: 'Find equipment, services or venues',
    ar: 'ابحث عن معدات أو خدمات أو قاعات',
  },
  'search.action': { en: 'Search marketplace', ar: 'ابحث في السوق' },
  'preview.message': { en: 'Plan your next event', ar: 'خطّط لمناسبتك القادمة' },
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  readonly currencies = Object.keys(rates) as Currency[];
  readonly language = signal<Language>(this.read('event-language') === 'ar' ? 'ar' : 'en');
  readonly currency = signal<Currency>(
    this.currencies.find((code) => code === this.read('event-currency')) ?? 'JOD',
  );
  readonly dir = computed(() => (this.language() === 'ar' ? 'rtl' : 'ltr'));

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.language();
      this.document.documentElement.dir = this.dir();
      try {
        this.document.defaultView?.localStorage.setItem('event-language', this.language());
        this.document.defaultView?.localStorage.setItem('event-currency', this.currency());
      } catch {
        /* Preferences remain active for this session. */
      }
    });
  }

  private read(key: string): string | null {
    try {
      return this.document.defaultView?.localStorage.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  t(key: string, language = this.language()): string {
    return translations[key]?.[language] ?? key;
  }

  convert(amount: number, from: Currency, to = this.currency()): number {
    return (amount / rates[from]) * rates[to];
  }

  formatMoney(amount: number, from: Currency = 'JOD', to = this.currency()): string {
    return new Intl.NumberFormat(this.language(), { style: 'currency', currency: to }).format(
      this.convert(amount, from, to),
    );
  }
}
