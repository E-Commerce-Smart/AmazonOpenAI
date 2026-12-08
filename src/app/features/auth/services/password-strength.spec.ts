import { describe, expect, it } from 'vitest';
import { PASSWORD_RULE, passwordStrength } from './password-strength';

describe('passwordStrength', () => {
  it('is weak when the Register form would refuse the password', () => {
    expect(passwordStrength('')).toBe('weak');
    expect(passwordStrength('Ab1!')).toBe('weak'); // too short
    expect(passwordStrength('abcdefgh')).toBe('weak'); // no number
    expect(passwordStrength('12345678')).toBe('weak'); // no letter
  });

  it('is medium when it is only just good enough', () => {
    expect(passwordStrength('abcdefg1')).toBe('medium');
    expect(passwordStrength('Abcdefg1')).toBe('medium'); // one extra habit (upper + lower case)
  });

  it('is strong with at least two extra good habits', () => {
    expect(passwordStrength('Abcdefg1!')).toBe('strong'); // upper + lower case and a symbol
    expect(passwordStrength('correct horse battery 9')).toBe('strong'); // symbol (spaces) and long
  });
});

describe('PASSWORD_RULE', () => {
  it('needs 8 characters with a letter and a number', () => {
    expect(PASSWORD_RULE.test('abcdefg1')).toBe(true);
    expect(PASSWORD_RULE.test('abcdefgh')).toBe(false);
    expect(PASSWORD_RULE.test('12345678')).toBe(false);
    expect(PASSWORD_RULE.test('abc1')).toBe(false);
  });
});
