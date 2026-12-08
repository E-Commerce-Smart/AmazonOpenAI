import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '@core/auth/auth-error';
import { AuthService } from '@core/auth/auth.service';
import { BiometricOfferComponent } from './biometric-offer.component';
import { SUCCESS_PAUSE_MS } from './face-scan-dialog.component';

const passkeySupported = signal(true);
const faceSupported = signal(true);
const canUnlockWithPasskey = signal(false);
const canUnlockWithFace = signal(false);
const authFake = {
  enablePasskey: vi.fn(),
  enableFaceUnlock: vi.fn(),
  passkeySupported,
  faceSupported,
  canUnlockWithPasskey,
  canUnlockWithFace,
};

describe('BiometricOfferComponent', () => {
  let element: HTMLElement;
  let finished: ReturnType<typeof vi.fn<() => void>>;

  const buttonWithText = (text: string) =>
    Array.from(element.querySelectorAll('button')).find((button) => button.textContent?.includes(text)) as HTMLButtonElement | undefined;

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    TestBed.tick();
  }

  async function click(text: string): Promise<void> {
    (buttonWithText(text) as HTMLButtonElement).click();
    await settle();
  }

  function render(): void {
    const fixture = TestBed.createComponent(BiometricOfferComponent);
    finished = vi.fn<() => void>();
    fixture.componentInstance.finished.subscribe(() => finished());
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    passkeySupported.set(true);
    faceSupported.set(true);
    canUnlockWithPasskey.set(false);
    canUnlockWithFace.set(false);
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: authFake }] });
  });

  it('offers both when the browser can do both and neither is enabled', () => {
    render();

    expect(buttonWithText('Enable fingerprint / Face ID')).toBeTruthy();
    expect(buttonWithText('Enable face unlock')).toBeTruthy();
  });

  it('shows the honest consent text for the face: on this device only, never in the database, a convenience', () => {
    render();

    const text = element.textContent ?? '';
    expect(text).toContain('only on this device');
    expect(text).toContain('never in our database');
    expect(text).toContain('convenience');
    expect(text).toContain('passkeys');
  });

  it('hides what the browser cannot do', () => {
    passkeySupported.set(false);
    faceSupported.set(false);
    render();

    expect(buttonWithText('Enable fingerprint / Face ID')).toBeUndefined();
    expect(buttonWithText('Enable face unlock')).toBeUndefined();
  });

  it('does not offer what is already enabled here', () => {
    canUnlockWithPasskey.set(true);
    render();

    expect(buttonWithText('Enable fingerprint / Face ID')).toBeUndefined();
    expect(buttonWithText('Enable face unlock')).toBeTruthy();
  });

  it('enables the face, stops offering it, and waits while the passkey is still offered', async () => {
    authFake.enableFaceUnlock.mockResolvedValue(undefined);
    render();

    await click('Enable face unlock');

    expect(element.querySelector('app-face-scan-dialog [role="dialog"]')).toBeTruthy();
    expect(authFake.enableFaceUnlock.mock.calls[0][0].preview).toBeInstanceOf(HTMLVideoElement);
    await new Promise((resolve) => setTimeout(resolve, SUCCESS_PAUSE_MS + 100)); // the green result pause
    TestBed.tick();

    expect(element.querySelector('app-face-scan-dialog')).toBeNull();
    expect(buttonWithText('Enable face unlock')).toBeUndefined();
    expect(buttonWithText('Enable fingerprint / Face ID')).toBeTruthy();
    expect(finished).not.toHaveBeenCalled();
  });

  it('finishes by itself when the last offer was enabled', async () => {
    faceSupported.set(false);
    authFake.enablePasskey.mockResolvedValue(undefined);
    render();

    await click('Enable fingerprint / Face ID');

    expect(finished).toHaveBeenCalled();
  });

  it('shows the friendly message when enabling the face fails, and stays', async () => {
    authFake.enableFaceUnlock.mockRejectedValue(new AuthError('face-camera-blocked'));
    render();

    await click('Enable face unlock');

    expect(element.querySelector('[role="alert"]')?.textContent).toContain('camera is blocked');
    expect(finished).not.toHaveBeenCalled();
  });

  it('says nothing when the person closes the passkey prompt', async () => {
    authFake.enablePasskey.mockRejectedValue(new AuthError('cancelled'));
    render();

    await click('Enable fingerprint / Face ID');

    expect(element.querySelector('[role="alert"]')).toBeNull();
    expect(finished).not.toHaveBeenCalled();
  });

  it('"Not now" finishes without enabling anything', async () => {
    render();

    await click('Not now');

    expect(authFake.enablePasskey).not.toHaveBeenCalled();
    expect(authFake.enableFaceUnlock).not.toHaveBeenCalled();
    expect(finished).toHaveBeenCalled();
  });
});
