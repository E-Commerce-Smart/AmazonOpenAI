import { describe, expect, it } from 'vitest';
import { needsApproval, waitingForApprovalText, welcomeText } from './register-notifications.logic';

describe('register notification texts', () => {
  it('only companies and providers need an approval', () => {
    expect(needsApproval({ role: 'company' })).toBe(true);
    expect(needsApproval({ role: 'provider' })).toBe(true);
    expect(needsApproval({ role: 'customer' })).toBe(false);
    expect(needsApproval({ role: 'admin' })).toBe(false);
  });

  it('welcomes a customer with a ready account', () => {
    expect(welcomeText({ role: 'customer' }).body).toContain('ready');
  });

  it('tells a company that an admin will review the account', () => {
    expect(welcomeText({ role: 'company' }).body).toContain('admin will review');
  });

  it('names the new account and its kind for the admins', () => {
    expect(waitingForApprovalText({ displayName: 'Lina Events', role: 'company' }).body).toBe('Lina Events registered as a company and is waiting for your approval.');
    expect(waitingForApprovalText({ displayName: 'Omar DJ', role: 'provider' }).body).toContain('as a provider');
  });
});
