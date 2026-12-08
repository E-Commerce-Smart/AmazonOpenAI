// OWNER: Eyad (eyad) — the little "weak / medium / strong" hint under the password field on the Register page.
export type PasswordStrength = 'weak' | 'medium' | 'strong';

export const MIN_PASSWORD_LENGTH = 8;
const STRONG_PASSWORD_LENGTH = 12;

/** At least 8 characters with a letter and a number. The Register form refuses anything weaker than this. */
export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

/**
 * Weak = the Register form would refuse it. Otherwise it is medium, and strong when it also has
 * at least two extra good habits (upper + lower case, a symbol, a long length).
 */
export function passwordStrength(password: string): PasswordStrength {
  if (!PASSWORD_RULE.test(password)) return 'weak';

  const extraGoodHabits = [
    /[a-z]/.test(password) && /[A-Z]/.test(password), // lower and upper case
    /[^A-Za-z0-9]/.test(password), // a symbol (a space counts)
    password.length >= STRONG_PASSWORD_LENGTH, // long
  ].filter(Boolean).length;

  return extraGoodHabits >= 2 ? 'strong' : 'medium';
}
