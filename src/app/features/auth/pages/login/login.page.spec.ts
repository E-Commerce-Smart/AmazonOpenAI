import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '@core/auth/auth-error';
import { AuthService } from '@core/auth/auth.service';
import type { User } from '@data/models/user.model';
import { SUCCESS_PAUSE_MS } from '../../components/face-scan-dialog.component';
import { LoginPage } from './login.page';

const passkeySupported = signal(false);
const canUnlockWithPasskey = signal(false);
const faceSupported = signal(false);
const canUnlockWithFace = signal(false);
const savedAccountEmail = signal<string | null>(null);
const authFake = {
  login: vi.fn(),
  loginWithGoogle: vi.fn(),
  loginWithPasskey: vi.fn(),
  unlockWithFace: vi.fn(),
  enableFaceUnlock: vi.fn(),
  removeFaceUnlock: vi.fn(),
  enablePasskey: vi.fn(),
  signOutCompletely: vi.fn(),
  resetPassword: vi.fn(),
  isSavedAccount: vi.fn(),
  passkeySupported,
  canUnlockWithPasskey,
  faceSupported,
  canUnlockWithFace,
  savedAccountEmail,
};

function profileWithRole(role: User['role']): User {
  return { id: 'user-1', role, status: 'active' } as User;
}

function setValue(element: HTMLInputElement, value: string): void {
  element.value = value;
  element.dispatchEvent(new Event('input'));
}

describe('LoginPage', () => {
  let page: HTMLElement;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  async function openLogin(url = '/auth/login'): Promise<void> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, LoginPage);
    page = harness.routeNativeElement as HTMLElement;
    navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    harness.detectChanges();
  }

  const emailInput = () => page.querySelector<HTMLInputElement>('input[type="email"]') as HTMLInputElement;
  const passwordInput = () => page.querySelector<HTMLInputElement>('input[type="password"]') as HTMLInputElement;
  const buttonWithText = (text: string) =>
    Array.from(page.querySelectorAll('button')).find((button) => button.textContent?.includes(text)) as HTMLButtonElement;

  /** The "Password / Face / Passkey" buttons (the exact label, so "Scan my face" is not mixed up with "Face"). */
  const methodButton = (label: string) =>
    Array.from(page.querySelectorAll<HTMLButtonElement>('.methods button')).find((button) => button.textContent?.trim() === label);

  async function chooseMethod(label: string): Promise<void> {
    await click(methodButton(label) as HTMLButtonElement);
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    TestBed.tick();
  }

  /** Waits for the "face recognized" pause of the scan window to end. */
  async function waitForScanPause(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, SUCCESS_PAUSE_MS + 100));
    TestBed.tick();
  }

  async function click(button: HTMLButtonElement): Promise<void> {
    button.click();
    await settle();
  }

  async function submitWith(email: string, password: string): Promise<void> {
    setValue(emailInput(), email);
    setValue(passwordInput(), password);
    await click(buttonWithText('Log in'));
  }

  beforeEach(() => {
    vi.resetAllMocks();
    passkeySupported.set(false);
    canUnlockWithPasskey.set(false);
    faceSupported.set(false);
    canUnlockWithFace.set(false);
    savedAccountEmail.set(null);
    authFake.isSavedAccount.mockImplementation((email: string) => email.trim().toLowerCase() === savedAccountEmail());
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'auth/login', component: LoginPage }]), { provide: AuthService, useValue: authFake }],
    });
  });

  it('shows the email and password fields, the Google button and a link to register', async () => {
    await openLogin();

    expect(emailInput()).toBeTruthy();
    expect(passwordInput()).toBeTruthy();
    expect(buttonWithText('Continue with Google')).toBeTruthy();
    expect(page.querySelector('a[href="/auth/register"]')).toBeTruthy();
  });

  describe('the three ways to log in', () => {
    it('always offers the password, and hides face and passkey when the browser cannot do them', async () => {
      await openLogin();

      expect(methodButton('Password')).toBeTruthy();
      expect(methodButton('Face')).toBeUndefined();
      expect(methodButton('Passkey')).toBeUndefined();
    });

    it('offers face and passkey when the browser can do them', async () => {
      faceSupported.set(true);
      passkeySupported.set(true);
      await openLogin();

      expect(methodButton('Face')).toBeTruthy();
      expect(methodButton('Passkey')).toBeTruthy();
    });

    it('starts with the password form, and switching shows only the chosen way', async () => {
      faceSupported.set(true);
      passkeySupported.set(true);
      await openLogin();
      expect(passwordInput()).toBeTruthy();

      await chooseMethod('Face');
      expect(passwordInput()).toBeNull();
      expect(buttonWithText('Scan my face')).toBeTruthy();

      await chooseMethod('Passkey');
      expect(buttonWithText('Scan my face')).toBeUndefined();
      expect(buttonWithText('Use fingerprint / Face ID')).toBeTruthy();

      await chooseMethod('Password');
      expect(passwordInput()).toBeTruthy();
    });

    it('starts with the email of the account saved on this browser', async () => {
      savedAccountEmail.set('lina@example.com');
      await openLogin();

      expect(emailInput().value).toBe('lina@example.com');
    });
  });

  describe('email + passkey (fingerprint / Face ID)', () => {
    beforeEach(() => {
      passkeySupported.set(true);
      savedAccountEmail.set('lina@example.com');
    });

    async function openPasskeyMethod(email = 'lina@example.com'): Promise<void> {
      await openLogin();
      await chooseMethod('Passkey');
      setValue(emailInput(), email);
    }

    it('logs in with the sensor and goes to the role home', async () => {
      authFake.loginWithPasskey.mockResolvedValue(profileWithRole('company'));
      await openPasskeyMethod();

      await click(buttonWithText('Use fingerprint / Face ID'));

      expect(authFake.loginWithPasskey).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/seller');
    });

    it('asks for the email first and does not open the sensor without it', async () => {
      await openPasskeyMethod('');

      await click(buttonWithText('Use fingerprint / Face ID'));

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('Type your email');
      expect(authFake.loginWithPasskey).not.toHaveBeenCalled();
    });

    it('explains that it works on the device where it was turned on when the email is another account', async () => {
      await openPasskeyMethod('someone@else.com');

      await click(buttonWithText('Use fingerprint / Face ID'));

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('log in with your password first');
      expect(authFake.loginWithPasskey).not.toHaveBeenCalled();
    });

    it('shows the friendly message when the passkey is not set up', async () => {
      authFake.loginWithPasskey.mockRejectedValue(new AuthError('passkey-not-set-up'));
      await openPasskeyMethod();

      await click(buttonWithText('Use fingerprint / Face ID'));

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('not set up');
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('says nothing when the person closes the sensor prompt', async () => {
      authFake.loginWithPasskey.mockRejectedValue(new AuthError('cancelled'));
      await openPasskeyMethod();

      await click(buttonWithText('Use fingerprint / Face ID'));

      expect(page.querySelector('[role="alert"]')).toBeNull();
    });

    it('shows the saved account and "Use another account" ends the saved session', async () => {
      canUnlockWithPasskey.set(true);
      authFake.signOutCompletely.mockResolvedValue(undefined);
      await openLogin();
      expect(page.textContent).toContain('Saved account: lina@example.com');

      await click(buttonWithText('Use another account'));

      expect(authFake.signOutCompletely).toHaveBeenCalled();
    });
  });

  describe('email + face', () => {
    beforeEach(() => {
      faceSupported.set(true);
      canUnlockWithFace.set(true);
      savedAccountEmail.set('lina@example.com');
    });

    async function openFaceMethod(email = 'lina@example.com'): Promise<void> {
      await openLogin();
      await chooseMethod('Face');
      setValue(emailInput(), email);
    }

    it('opens the scan window with the live camera when the button is pressed', async () => {
      authFake.unlockWithFace.mockReturnValue(new Promise(() => undefined));
      await openFaceMethod();

      await click(buttonWithText('Scan my face'));

      expect(page.querySelector('app-face-scan-dialog [role="dialog"]')).toBeTruthy();
      expect(page.querySelector('app-face-scan-dialog video')).toBeTruthy();
      expect(authFake.unlockWithFace).toHaveBeenCalled();
      expect(navigateSpy).not.toHaveBeenCalled(); // nobody is in until the scan says so
    });

    it('asks for the email first and does not open the camera without it', async () => {
      await openFaceMethod('');

      await click(buttonWithText('Scan my face'));

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('Type your email');
      expect(page.querySelector('app-face-scan-dialog')).toBeNull();
    });

    it('does not open the camera for an email whose face is not saved on this browser', async () => {
      await openFaceMethod('someone@else.com');

      await click(buttonWithText('Scan my face'));

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('log in with your password first');
      expect(page.querySelector('app-face-scan-dialog')).toBeNull();
    });

    it('goes to the role home after the face is recognized', async () => {
      authFake.unlockWithFace.mockResolvedValue(profileWithRole('customer'));
      await openFaceMethod();

      await click(buttonWithText('Scan my face'));
      expect(navigateSpy).not.toHaveBeenCalled(); // the green result is still showing
      await waitForScanPause();

      expect(navigateSpy).toHaveBeenCalledWith('/');
      expect(page.querySelector('app-face-scan-dialog')).toBeNull();
    });

    it('shows the friendly message when the face does not match', async () => {
      authFake.unlockWithFace.mockRejectedValue(new AuthError('face-too-many-tries'));
      await openFaceMethod();

      await click(buttonWithText('Scan my face'));

      expect(page.querySelector('app-face-scan-dialog [role="alert"]')?.textContent).toContain('password or passkey');
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('lets the person close the scan window and use the password instead', async () => {
      authFake.unlockWithFace.mockRejectedValue(new AuthError('face-too-many-tries'));
      await openFaceMethod();
      await click(buttonWithText('Scan my face'));

      await click(buttonWithText('Use password instead'));

      expect(page.querySelector('app-face-scan-dialog')).toBeNull();
      expect(emailInput()).toBeTruthy();
    });

    it('shows a way to turn the face off, and it removes the face from this device', async () => {
      authFake.removeFaceUnlock.mockResolvedValue(undefined);
      await openLogin();

      await click(buttonWithText('Turn off face unlock'));

      expect(authFake.removeFaceUnlock).toHaveBeenCalled();
    });

    it('offers face login after a password login when the camera is available', async () => {
      canUnlockWithFace.set(false);
      savedAccountEmail.set(null);
      authFake.login.mockResolvedValue(profileWithRole('customer'));
      await openLogin();

      await submitWith('lina@example.com', 'secret123');

      expect(page.textContent).toContain('Enable face unlock');
      expect(navigateSpy).not.toHaveBeenCalled();
    });
  });

  describe('offer to enable fingerprint / Face ID after a password login', () => {
    async function loginWithPassword(): Promise<void> {
      authFake.login.mockResolvedValue(profileWithRole('customer'));
      await openLogin('/auth/login?returnUrl=/events');
      await submitWith('lina@example.com', 'secret123');
    }

    it('offers it when the browser can do it and it is not enabled here yet', async () => {
      passkeySupported.set(true);

      await loginWithPassword();

      expect(page.textContent).toContain('Enable fingerprint / Face ID');
      expect(navigateSpy).not.toHaveBeenCalled(); // we wait for the choice
    });

    it('does not offer it when the browser cannot do it', async () => {
      await loginWithPassword();

      expect(navigateSpy).toHaveBeenCalledWith('/events');
    });

    it('does not offer it again when it is already enabled for this account here', async () => {
      passkeySupported.set(true);
      canUnlockWithPasskey.set(true);

      await loginWithPassword();

      expect(navigateSpy).toHaveBeenCalledWith('/events');
    });

    it('enables it and then goes to the page the person wanted', async () => {
      passkeySupported.set(true);
      authFake.enablePasskey.mockResolvedValue(undefined);
      await loginWithPassword();

      await click(buttonWithText('Enable fingerprint / Face ID'));

      expect(authFake.enablePasskey).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/events');
    });

    it('"Not now" skips it and goes on', async () => {
      passkeySupported.set(true);
      await loginWithPassword();

      await click(buttonWithText('Not now'));

      expect(authFake.enablePasskey).not.toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/events');
    });

    it('stays on the offer and shows the message when enabling fails', async () => {
      passkeySupported.set(true);
      authFake.enablePasskey.mockRejectedValue(new AuthError('passkey-failed'));
      await loginWithPassword();

      await click(buttonWithText('Enable fingerprint / Face ID'));

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('could not verify');
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('says nothing when the person closes the sensor prompt', async () => {
      passkeySupported.set(true);
      authFake.enablePasskey.mockRejectedValue(new AuthError('cancelled'));
      await loginWithPassword();

      await click(buttonWithText('Enable fingerprint / Face ID'));

      expect(page.querySelector('[role="alert"]')).toBeNull();
      expect(navigateSpy).not.toHaveBeenCalled();
    });
  });

  describe('validation: nothing is sent when the input is wrong', () => {
    it('empty form', async () => {
      await openLogin();

      await click(buttonWithText('Log in'));

      expect(authFake.login).not.toHaveBeenCalled();
      expect(page.textContent).toContain('This field is required.');
    });

    it('bad email', async () => {
      await openLogin();

      await submitWith('not-an-email', 'secret123');

      expect(authFake.login).not.toHaveBeenCalled();
      expect(page.textContent).toContain('Enter a valid email address.');
    });

    it('password shorter than 8 characters', async () => {
      await openLogin();

      await submitWith('lina@example.com', 'short');

      expect(authFake.login).not.toHaveBeenCalled();
      expect(page.textContent).toContain('Enter at least 8 characters.');
    });
  });

  describe('successful login', () => {
    it('goes to the returnUrl', async () => {
      authFake.login.mockResolvedValue(profileWithRole('customer'));
      await openLogin('/auth/login?returnUrl=/events');

      await submitWith('lina@example.com', 'secret123');

      expect(authFake.login).toHaveBeenCalledWith('lina@example.com', 'secret123');
      expect(navigateSpy).toHaveBeenCalledWith('/events');
    });

    it.each([
      ['customer', '/'],
      ['company', '/seller'],
      ['provider', '/seller'],
      ['admin', '/admin'],
    ] as const)('sends a %s to %s when there is no returnUrl', async (role, expectedUrl) => {
      authFake.login.mockResolvedValue(profileWithRole(role));
      await openLogin();

      await submitWith('lina@example.com', 'secret123');

      expect(navigateSpy).toHaveBeenCalledWith(expectedUrl);
    });

    it('ignores a returnUrl that points to another website', async () => {
      authFake.login.mockResolvedValue(profileWithRole('customer'));
      await openLogin('/auth/login?returnUrl=https://evil.com');

      await submitWith('lina@example.com', 'secret123');

      expect(navigateSpy).toHaveBeenCalledWith('/');
    });
  });

  describe('failed login', () => {
    it('shows one generic message and stays on the page', async () => {
      authFake.login.mockRejectedValue(new AuthError('wrong-credentials'));
      await openLogin();

      await submitWith('lina@example.com', 'secret123');

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('Wrong email or password.');
      expect(navigateSpy).not.toHaveBeenCalled();
      expect(buttonWithText('Log in').disabled).toBe(false);
    });

    it('tells a pending company that an admin has to approve it first', async () => {
      authFake.login.mockRejectedValue(new AuthError('pending-approval'));
      await openLogin();

      await submitWith('owner@royal.com', 'secret123');

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('An admin has to approve your company first');
    });

    it('shows a friendly message (not a raw error) for an unexpected failure', async () => {
      authFake.login.mockRejectedValue({ code: 'auth/some-new-code' });
      await openLogin();

      await submitWith('lina@example.com', 'secret123');

      const message = page.querySelector('[role="alert"]')?.textContent ?? '';
      expect(message).toContain('Something went wrong');
      expect(message).not.toContain('auth/');
    });

    it('shows a network message when the connection fails', async () => {
      authFake.login.mockRejectedValue(new AuthError('network'));
      await openLogin();

      await submitWith('lina@example.com', 'secret123');

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('internet connection');
    });
  });

  it('disables the buttons while a request is running', async () => {
    let finishLogin: (user: User) => void = () => undefined;
    authFake.login.mockReturnValue(new Promise<User>((resolve) => (finishLogin = resolve)));
    await openLogin();

    await submitWith('lina@example.com', 'secret123');

    expect(buttonWithText('Please wait').disabled).toBe(true);
    expect(buttonWithText('Continue with Google').disabled).toBe(true);

    finishLogin(profileWithRole('customer'));
    await settle();
    expect(buttonWithText('Log in').disabled).toBe(false);
  });

  describe('Google', () => {
    it('logs in with Google and goes to the role home', async () => {
      authFake.loginWithGoogle.mockResolvedValue(profileWithRole('customer'));
      await openLogin();

      await click(buttonWithText('Continue with Google'));

      expect(authFake.loginWithGoogle).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/');
    });

    it('shows no error when the person simply closes the Google window', async () => {
      authFake.loginWithGoogle.mockRejectedValue(new AuthError('cancelled'));
      await openLogin();

      await click(buttonWithText('Continue with Google'));

      expect(page.querySelector('[role="alert"]')).toBeNull();
    });
  });

  describe('forgot password', () => {
    it('asks for the email first and sends nothing when it is missing', async () => {
      await openLogin();

      await click(buttonWithText('Forgot password?'));

      expect(authFake.resetPassword).not.toHaveBeenCalled();
      expect(page.querySelector('[role="alert"]')?.textContent).toContain('Type your email above first');
    });

    it('sends the reset email and answers the same way for every address', async () => {
      authFake.resetPassword.mockResolvedValue(undefined);
      await openLogin();
      setValue(emailInput(), 'lina@example.com');

      await click(buttonWithText('Forgot password?'));

      expect(authFake.resetPassword).toHaveBeenCalledWith('lina@example.com');
      expect(page.querySelector('[role="status"]')?.textContent).toContain('If an account exists');
    });
  });

  it('explains "waiting for approval" when a guard sent the person here', async () => {
    await openLogin('/auth/login?reason=pending-approval');

    expect(page.querySelector('[role="status"]')?.textContent).toContain('An admin has to approve your company first');
  });
});
