import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { OPTIONAL_WEB_URL, passwordsMatch } from './auth-validators';

function groupWith(password: string, confirmPassword: string): FormGroup {
  return new FormGroup({ password: new FormControl(password), confirmPassword: new FormControl(confirmPassword) });
}

describe('passwordsMatch', () => {
  it('passes when both passwords are the same', () => {
    expect(passwordsMatch(groupWith('secret123', 'secret123'))).toBeNull();
  });

  it('fails when they are different', () => {
    expect(passwordsMatch(groupWith('secret123', 'secret124'))).toEqual({ passwordMismatch: true });
  });
});

describe('OPTIONAL_WEB_URL', () => {
  it('accepts http and https addresses', () => {
    expect(OPTIONAL_WEB_URL.test('https://example.com/logo.png')).toBe(true);
    expect(OPTIONAL_WEB_URL.test('http://example.com')).toBe(true);
  });

  it('refuses other text', () => {
    expect(OPTIONAL_WEB_URL.test('javascript:alert(1)')).toBe(false);
    expect(OPTIONAL_WEB_URL.test('logo.png')).toBe(false);
  });
});
