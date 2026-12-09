import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  beforeEach(() => localStorage.clear());

  it('uses a common currency without converting identical currencies', () => {
    const preferences = TestBed.inject(I18nService);
    expect(preferences.convert(100, 'JOD', 'USD')).toBeCloseTo(141);
    expect(preferences.convert(141, 'USD', 'JOD')).toBeCloseTo(100);
    expect(preferences.convert(50, 'EUR', 'EUR')).toBeCloseTo(50);
  });

  it('restores saved preferences and resolves Arabic translations', () => {
    localStorage.setItem('event-language', 'ar');
    localStorage.setItem('event-currency', 'EUR');
    const preferences = TestBed.inject(I18nService);
    expect(preferences.dir()).toBe('rtl');
    expect(preferences.currency()).toBe('EUR');
    expect(preferences.t('search.action')).toBe('ابحث في السوق');
  });
});
