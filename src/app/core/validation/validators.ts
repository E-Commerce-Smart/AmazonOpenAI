// OWNER: Wadea (wadea) — shared form validators. The brief demands validation on EVERYTHING (dates, email, quantity).
import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const toDate = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? Date.parse(v.slice(0, 10) + 'T00:00:00Z') : NaN);
const todayUtc = () => Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');

/** Date (YYYY-MM-DD) must be today or later. */
export const futureDate: ValidatorFn = (c) => {
  if (!c.value) return null;
  const t = toDate(c.value);
  return Number.isNaN(t) ? { date: true } : t < todayUtc() ? { pastDate: true } : null;
};

/** On a FormGroup: `endKey` must be strictly after `startKey`. */
export const dateRange = (startKey: string, endKey: string): ValidatorFn => (g: AbstractControl): ValidationErrors | null => {
  const s = toDate(g.get(startKey)?.value), e = toDate(g.get(endKey)?.value);
  return Number.isNaN(s) || Number.isNaN(e) || e > s ? null : { dateRange: true };
};

/** Whole number between min and max (max can be the available stock). */
export const quantity = (min = 1, max = Number.MAX_SAFE_INTEGER): ValidatorFn => (c) => {
  if (c.value === null || c.value === '') return null;
  const n = Number(c.value);
  if (!Number.isInteger(n)) return { integer: true };
  return n < min ? { min: { min, actual: n } } : n > max ? { max: { max, actual: n } } : null;
};

/** Jordanian-friendly phone: optional +962 / 0 prefix, 7-15 digits. */
export const phone: ValidatorFn = (c) => (!c.value || /^\+?\d[\d\s-]{6,14}$/.test(String(c.value)) ? null : { phone: true });
