// OWNER: Eyad (eyad) — validators that only the auth forms need.
import type { AbstractControl, ValidationErrors } from '@angular/forms';

/** On a FormGroup with the controls `password` and `confirmPassword`: both must be the same. */
export function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  return password === confirmPassword ? null : { passwordMismatch: true };
}

/** An optional web address: empty is fine, otherwise it must start with http:// or https://. */
export const OPTIONAL_WEB_URL = /^https?:\/\/\S+$/i;
