import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '@core/auth/auth-error';
import { AuthService } from '@core/auth/auth.service';
import { RegisterNotificationsService } from '../../services/register-notifications.service';
import { RegisterPage } from './register.page';

const authFake = {
  register: vi.fn(),
  finishSetup: vi.fn(),
  enablePasskey: vi.fn(),
  enableFaceUnlock: vi.fn(),
  passkeySupported: vi.fn(),
  faceSupported: vi.fn(),
  canUnlockWithPasskey: vi.fn(),
  canUnlockWithFace: vi.fn(),
};

const notificationsFake = { afterSignUp: vi.fn() };

function setValue(element: Element | null, value: string): void {
  const field = element as HTMLInputElement | HTMLTextAreaElement;
  field.value = value;
  field.dispatchEvent(new Event('input'));
}

describe('RegisterPage', () => {
  let page: HTMLElement;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  async function openRegister(): Promise<void> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/auth/register', RegisterPage);
    page = harness.routeNativeElement as HTMLElement;
    navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    harness.detectChanges();
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    TestBed.tick();
  }

  const buttonWithText = (text: string) =>
    Array.from(page.querySelectorAll('button')).find((button) => button.textContent?.includes(text)) as HTMLButtonElement;

  async function click(text: string): Promise<void> {
    buttonWithText(text).click();
    await settle();
  }

  async function chooseType(title: string): Promise<void> {
    const option = Array.from(page.querySelectorAll('label.type')).find((label) => label.textContent?.includes(title));
    (option?.querySelector('input') as HTMLInputElement).click();
    await settle();
  }

  /** Fills step 2. Any value can be changed to test a mistake. */
  async function fillDetails(changes: Partial<Record<'name' | 'email' | 'phone' | 'password' | 'confirm', string>> = {}): Promise<void> {
    const values = { name: 'Lina Haddad', email: 'lina@example.com', phone: '0791234567', password: 'secret123', confirm: 'secret123', ...changes };
    const passwordInputs = page.querySelectorAll('input[autocomplete="new-password"]');
    setValue(page.querySelector('input[autocomplete="name"]'), values.name);
    setValue(page.querySelector('input[type="email"]'), values.email);
    setValue(page.querySelector('input[type="tel"]'), values.phone);
    setValue(passwordInputs[0], values.password);
    setValue(passwordInputs[1], values.confirm);
    await settle();
  }

  async function fillCompany(changes: Partial<Record<'name' | 'city' | 'description' | 'logo', string>> = {}): Promise<void> {
    const values = { name: 'Royal Events', city: 'Amman', description: 'Chairs, tables and stages for events', logo: '', ...changes };
    const textInputs = page.querySelectorAll('input[type="text"]');
    setValue(textInputs[0], values.name);
    setValue(textInputs[1], values.city);
    setValue(page.querySelector('textarea'), values.description);
    setValue(page.querySelector('input[type="url"]'), values.logo);
    await settle();
  }

  beforeEach(() => {
    vi.resetAllMocks();
    authFake.passkeySupported.mockReturnValue(false);
    authFake.faceSupported.mockReturnValue(false);
    authFake.canUnlockWithPasskey.mockReturnValue(false);
    authFake.canUnlockWithFace.mockReturnValue(false);
    authFake.finishSetup.mockResolvedValue(undefined);
    notificationsFake.afterSignUp.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'auth/register', component: RegisterPage }]),
        { provide: AuthService, useValue: authFake },
        { provide: RegisterNotificationsService, useValue: notificationsFake },
      ],
    });
  });

  describe('step 1: account type', () => {
    it('offers customer, company and provider, and never admin', async () => {
      await openRegister();

      const values = Array.from(page.querySelectorAll<HTMLInputElement>('input[type="radio"]')).map((radio) => radio.value);

      expect(values).toEqual(['customer', 'company', 'provider']);
    });

    it('draws one progress bar for each step', async () => {
      await openRegister();
      expect(page.querySelectorAll('.steps li').length).toBe(2);

      await chooseType('Company');
      expect(page.querySelectorAll('.steps li').length).toBe(3);
    });

    it('has 2 steps for a customer and 3 for a company or provider', async () => {
      await openRegister();
      expect(page.textContent).toContain('Step 1 of 2');

      await chooseType('Company');
      expect(page.textContent).toContain('Step 1 of 3');

      await chooseType('Customer');
      expect(page.textContent).toContain('Step 1 of 2');
    });
  });

  describe('step 2: your details (nothing is sent when the input is wrong)', () => {
    beforeEach(async () => {
      await openRegister();
      await click('Next');
    });

    it('shows the details form', () => {
      expect(page.textContent).toContain('Step 2 of 2');
      expect(page.querySelector('input[autocomplete="name"]')).toBeTruthy();
    });

    it('empty form: shows the errors and sends nothing', async () => {
      await click('Create account');

      expect(authFake.register).not.toHaveBeenCalled();
      expect(page.textContent).toContain('This field is required.');
    });

    it('passwords that are not the same', async () => {
      await fillDetails({ confirm: 'secret124' });

      await click('Create account');

      expect(authFake.register).not.toHaveBeenCalled();
      expect(page.textContent).toContain('The two passwords are not the same.');
    });

    it('password without a number', async () => {
      await fillDetails({ password: 'onlyletters', confirm: 'onlyletters' });

      await click('Create account');

      expect(authFake.register).not.toHaveBeenCalled();
      expect(page.textContent).toContain('The format is not valid.');
    });

    it('bad email', async () => {
      await fillDetails({ email: 'not-an-email' });

      await click('Create account');

      expect(authFake.register).not.toHaveBeenCalled();
      expect(page.textContent).toContain('Enter a valid email address.');
    });

    it('bad phone', async () => {
      await fillDetails({ phone: 'abc' });

      await click('Create account');

      expect(authFake.register).not.toHaveBeenCalled();
      expect(page.textContent).toContain('Enter a valid phone number.');
    });

    it('shows how strong the password is', async () => {
      await fillDetails({ password: 'abc' });
      expect(page.querySelector('.strength')?.textContent).toContain('Weak');

      await fillDetails({ password: 'Abcdefg1!' });
      expect(page.querySelector('.strength')?.textContent).toContain('Strong');
    });
  });

  describe('customer sign-up', () => {
    it('registers a customer (phone is optional) and goes to the home page', async () => {
      authFake.register.mockResolvedValue({ role: 'customer' });
      await openRegister();
      await click('Next');
      await fillDetails({ phone: '' });

      await click('Create account');

      expect(authFake.register).toHaveBeenCalledWith({
        email: 'lina@example.com',
        password: 'secret123',
        displayName: 'Lina Haddad',
        phone: '',
        role: 'customer',
        company: undefined,
      });
      expect(navigateSpy).toHaveBeenCalledWith('/');
    });

    it('sends the sign-up notifications for the new account', async () => {
      const newUser = { id: 'u1', role: 'customer' };
      authFake.register.mockResolvedValue(newUser);
      await openRegister();
      await click('Next');
      await fillDetails({});

      await click('Create account');

      expect(notificationsFake.afterSignUp).toHaveBeenCalledWith(newUser);
      expect(navigateSpy).toHaveBeenCalledWith('/');
    });

    it('does not send notifications when the sign-up fails', async () => {
      authFake.register.mockRejectedValue(new AuthError('email-in-use'));
      await openRegister();
      await click('Next');
      await fillDetails({});

      await click('Create account');

      expect(notificationsFake.afterSignUp).not.toHaveBeenCalled();
    });

    it('offers fingerprint / Face ID after sign-up when the device supports it', async () => {
      authFake.passkeySupported.mockReturnValue(true);
      authFake.register.mockResolvedValue({ role: 'customer' });
      await openRegister();
      await click('Next');
      await fillDetails();

      await click('Create account');

      expect(page.textContent).toContain('Enable fingerprint / Face ID');
      expect(navigateSpy).not.toHaveBeenCalled(); // we wait for the choice
    });

    it('enables fingerprint / Face ID and then goes home', async () => {
      authFake.passkeySupported.mockReturnValue(true);
      authFake.register.mockResolvedValue({ role: 'customer' });
      authFake.enablePasskey.mockResolvedValue(undefined);
      await openRegister();
      await click('Next');
      await fillDetails();
      await click('Create account');

      await click('Enable fingerprint / Face ID');

      expect(authFake.enablePasskey).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/');
    });

    it('stays on the offer and shows the message when enabling fails', async () => {
      authFake.passkeySupported.mockReturnValue(true);
      authFake.register.mockResolvedValue({ role: 'customer' });
      authFake.enablePasskey.mockRejectedValue(new AuthError('passkey-failed'));
      await openRegister();
      await click('Next');
      await fillDetails();
      await click('Create account');

      await click('Enable fingerprint / Face ID');

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('could not verify');
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('offers camera face unlock after sign-up when only the camera is available', async () => {
      authFake.faceSupported.mockReturnValue(true);
      authFake.register.mockResolvedValue({ role: 'customer' });
      await openRegister();
      await click('Next');
      await fillDetails();

      await click('Create account');

      expect(page.textContent).toContain('Enable face unlock');
      expect(page.textContent).toContain('never in our database');
    });

    it('lets the customer skip fingerprint / Face ID', async () => {
      authFake.passkeySupported.mockReturnValue(true);
      authFake.register.mockResolvedValue({ role: 'customer' });
      await openRegister();
      await click('Next');
      await fillDetails();
      await click('Create account');

      await click('Not now');

      expect(authFake.enablePasskey).not.toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/');
    });

    it('shows a friendly message when the email is already registered', async () => {
      authFake.register.mockRejectedValue(new AuthError('email-in-use'));
      await openRegister();
      await click('Next');
      await fillDetails();

      await click('Create account');

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('already registered');
      expect(navigateSpy).not.toHaveBeenCalled();
      expect(buttonWithText('Create account').disabled).toBe(false);
    });

    it('disables the button while the account is being created', async () => {
      let finishRegister: (value: unknown) => void = () => undefined;
      authFake.register.mockReturnValue(new Promise((resolve) => (finishRegister = resolve)));
      await openRegister();
      await click('Next');
      await fillDetails();

      await click('Create account');
      expect(buttonWithText('Please wait').disabled).toBe(true);

      finishRegister({ role: 'customer' });
      await settle();
    });
  });

  describe('company and provider sign-up', () => {
    async function reachCompanyStep(accountType = 'Company'): Promise<void> {
      await openRegister();
      await chooseType(accountType);
      await click('Next');
      await fillDetails();
      await click('Next');
    }

    it('needs a phone number', async () => {
      await openRegister();
      await chooseType('Company');
      await click('Next');
      await fillDetails({ phone: '' });

      await click('Next');

      expect(page.textContent).toContain('Step 2 of 3'); // blocked on the details step
      expect(page.textContent).toContain('This field is required.');
    });

    it('asks for the company details on step 3', async () => {
      await reachCompanyStep();

      expect(page.textContent).toContain('Step 3 of 3');
      expect(page.textContent).toContain('Company name');
    });

    it('empty company form: shows the errors and sends nothing', async () => {
      await reachCompanyStep();

      await click('Create account');

      expect(authFake.register).not.toHaveBeenCalled();
      expect(page.textContent).toContain('This field is required.');
    });

    it('refuses a logo that is not a web address', async () => {
      await reachCompanyStep();
      await fillCompany({ logo: 'logo.png' });

      await click('Create account');

      expect(authFake.register).not.toHaveBeenCalled();
      expect(page.textContent).toContain('The format is not valid.');
    });

    it('registers the company and explains that an admin will review it (no redirect)', async () => {
      authFake.register.mockResolvedValue({ role: 'company', status: 'pending' });
      await reachCompanyStep();
      await fillCompany({ logo: 'https://example.com/logo.png' });

      await click('Create account');

      expect(authFake.register).toHaveBeenCalledWith({
        email: 'lina@example.com',
        password: 'secret123',
        displayName: 'Lina Haddad',
        phone: '0791234567',
        role: 'company',
        company: { name: 'Royal Events', city: 'Amman', description: 'Chairs, tables and stages for events', logoUrl: 'https://example.com/logo.png' },
      });
      expect(authFake.finishSetup).toHaveBeenCalled(); // nothing to offer on this browser: the sign-up session ends right away
      expect(page.textContent).toContain('An admin will review your account');
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    describe('the passkey and face offer (every role, before the sign-up ends)', () => {
      beforeEach(() => {
        authFake.passkeySupported.mockReturnValue(true);
        authFake.faceSupported.mockReturnValue(true);
        authFake.register.mockResolvedValue({ role: 'company', status: 'pending' });
      });

      it('offers both to a company right after sign-up and keeps its session open meanwhile', async () => {
        await reachCompanyStep();
        await fillCompany();

        await click('Create account');

        expect(page.textContent).toContain('Enable fingerprint / Face ID');
        expect(page.textContent).toContain('Enable face unlock');
        expect(page.textContent).toContain('An admin will review your account first');
        expect(authFake.finishSetup).not.toHaveBeenCalled();
        expect(page.textContent).not.toContain('Thanks!');
      });

      it('ends the sign-up and shows the thank-you message when the company skips it', async () => {
        await reachCompanyStep();
        await fillCompany();
        await click('Create account');

        await click('Not now');

        expect(authFake.finishSetup).toHaveBeenCalled();
        expect(page.textContent).toContain('Thanks!');
        expect(navigateSpy).not.toHaveBeenCalled();
      });

      it('lets the company enable the passkey first, then shows the thank-you message', async () => {
        authFake.passkeySupported.mockReturnValue(true);
        authFake.faceSupported.mockReturnValue(false);
        authFake.enablePasskey.mockResolvedValue(undefined);
        await reachCompanyStep();
        await fillCompany();
        await click('Create account');

        await click('Enable fingerprint / Face ID');

        expect(authFake.enablePasskey).toHaveBeenCalled();
        expect(authFake.finishSetup).toHaveBeenCalled();
        expect(page.textContent).toContain('Thanks!');
      });

      it('still shows the thank-you message when ending the session fails', async () => {
        authFake.finishSetup.mockRejectedValue(new Error('sign-out failed'));
        await reachCompanyStep();
        await fillCompany();
        await click('Create account');

        await click('Not now');

        expect(page.textContent).toContain('Thanks!');
      });
    });

    it('sends the role "provider" for a service provider', async () => {
      authFake.register.mockResolvedValue({ role: 'provider', status: 'pending' });
      await reachCompanyStep('Service provider');
      await fillCompany();

      await click('Create account');

      expect(authFake.register).toHaveBeenCalledWith(expect.objectContaining({ role: 'provider' }));
    });

    it('keeps the form and shows the error when sign-up fails', async () => {
      authFake.register.mockRejectedValue(new AuthError('network'));
      await reachCompanyStep();
      await fillCompany();

      await click('Create account');

      expect(page.querySelector('[role="alert"]')?.textContent).toContain('internet connection');
      expect(page.textContent).not.toContain('An admin will review');
    });

    it('can go back to change the account type', async () => {
      await reachCompanyStep();

      await click('Back');
      await click('Back');

      expect(page.textContent).toContain('Step 1 of 3');
    });
  });
});
