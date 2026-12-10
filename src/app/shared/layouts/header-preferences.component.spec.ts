// OWNER: Wadea (wadea) — tests of the language and currency pickers in the navbar.
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { HeaderPreferencesComponent } from './header-preferences.component';

function createPicker() {
  localStorage.clear();
  const fixture = TestBed.createComponent(HeaderPreferencesComponent);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const language = root.querySelector('select[aria-label="Language"]') as HTMLSelectElement;
  const currency = root.querySelector('select[aria-label="Currency"]') as HTMLSelectElement;
  return { fixture, language, currency, i18n: TestBed.inject(I18nService) };
}

function choose(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

describe('HeaderPreferencesComponent', () => {
  afterEach(() => localStorage.clear());

  it('shows the current language and currency, and every currency of the service', () => {
    const { language, currency, i18n } = createPicker();
    expect(language.value).toBe('en');
    expect(currency.value).toBe('JOD');
    expect([...currency.options].map((option) => option.value)).toEqual(i18n.currencies);
  });

  it('switches the language to Arabic (right to left) and back', () => {
    const { fixture, language, i18n } = createPicker();
    choose(language, 'ar');
    fixture.detectChanges();
    expect(i18n.language()).toBe('ar');
    expect(i18n.dir()).toBe('rtl');
    choose(language, 'en');
    expect(i18n.language()).toBe('en');
  });

  it('changes the currency', () => {
    const { currency, i18n } = createPicker();
    choose(currency, 'USD');
    expect(i18n.currency()).toBe('USD');
  });

  it('ignores a currency that is not in the list', () => {
    const { currency, i18n } = createPicker();
    const option = document.createElement('option');
    option.value = 'XYZ';
    currency.append(option);
    choose(currency, 'XYZ');
    expect(i18n.currency()).toBe('JOD');
  });

  it('has a clear name for screen readers on both pickers', () => {
    const { fixture } = createPicker();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Language and currency');
  });
});
