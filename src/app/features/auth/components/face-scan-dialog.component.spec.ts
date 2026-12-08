import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '@core/auth/auth-error';
import { AuthService } from '@core/auth/auth.service';
import type { User } from '@data/models/user.model';
import { FaceScanDialogComponent, SUCCESS_PAUSE_MS } from './face-scan-dialog.component';

const authFake = { unlockWithFace: vi.fn(), enableFaceUnlock: vi.fn() };
const USER = { id: 'user-1', role: 'customer', status: 'active' } as User;

describe('FaceScanDialogComponent', () => {
  let fixture: ComponentFixture<FaceScanDialogComponent>;
  let element: HTMLElement;
  let succeeded: ReturnType<typeof vi.fn<(user: User | undefined) => void>>;
  let closed: ReturnType<typeof vi.fn<() => void>>;

  /** Lets the scan promise and the pause timer run, then redraws. */
  async function flush(milliseconds = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(milliseconds);
    TestBed.tick();
    fixture.detectChanges();
  }

  function open(mode: 'unlock' | 'enable' = 'unlock'): void {
    fixture = TestBed.createComponent(FaceScanDialogComponent);
    fixture.componentRef.setInput('mode', mode);
    succeeded = vi.fn<(user: User | undefined) => void>();
    closed = vi.fn<() => void>();
    fixture.componentInstance.succeeded.subscribe((user) => succeeded(user));
    fixture.componentInstance.closed.subscribe(() => closed());
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  }

  const buttonWithText = (text: string) =>
    Array.from(element.querySelectorAll('button')).find((button) => button.textContent?.includes(text)) as HTMLButtonElement | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: authFake }] });
  });

  afterEach(() => vi.useRealTimers());

  it('shows the live camera and starts the scan with that video and a cancel signal', async () => {
    authFake.unlockWithFace.mockReturnValue(new Promise(() => undefined));
    open();
    await flush();

    const options = authFake.unlockWithFace.mock.calls[0][0];
    expect(options.preview).toBeInstanceOf(HTMLVideoElement);
    expect(element.contains(options.preview)).toBe(true);
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(element.querySelector('[role="dialog"]')).toBeTruthy();
    expect(element.textContent).toContain('Look straight at the camera');
  });

  it('shows which try the scan is on', async () => {
    authFake.unlockWithFace.mockReturnValue(new Promise(() => undefined));
    open();
    await flush();
    expect(element.textContent).toContain('Try 1 of 3');

    authFake.unlockWithFace.mock.calls[0][0].onTry(2);
    await flush();

    expect(element.textContent).toContain('Try 2 of 3');
  });

  describe('when the face matches', () => {
    it('shows the green result, then tells the page after a short pause', async () => {
      authFake.unlockWithFace.mockResolvedValue(USER);
      open();
      await flush();

      expect(element.textContent).toContain('Face recognized');
      expect(element.querySelector('.frame')?.getAttribute('data-state')).toBe('success');
      expect(succeeded).not.toHaveBeenCalled();

      await flush(SUCCESS_PAUSE_MS);

      expect(succeeded).toHaveBeenCalledWith(USER);
    });

    it('hides Cancel once it worked', async () => {
      authFake.unlockWithFace.mockResolvedValue(USER);
      open();
      await flush();

      expect(buttonWithText('Cancel')).toBeUndefined();
    });
  });

  describe('when the face does not match', () => {
    beforeEach(() => {
      authFake.unlockWithFace.mockRejectedValue(new AuthError('face-too-many-tries'));
    });

    it('shows the red result with the friendly message and does not let anybody in', async () => {
      open();
      await flush();

      expect(element.querySelector('.frame')?.getAttribute('data-state')).toBe('failed');
      expect(element.textContent).toContain('We could not verify it is you');
      expect(element.querySelector('[role="alert"]')?.textContent).toContain('password or passkey');
      expect(succeeded).not.toHaveBeenCalled();
    });

    it('"Try again" scans again', async () => {
      open();
      await flush();

      buttonWithText('Try again')?.click();
      await flush();

      expect(authFake.unlockWithFace).toHaveBeenCalledTimes(2);
    });

    it('"Use password instead" closes the window', async () => {
      open();
      await flush();

      buttonWithText('Use password instead')?.click();

      expect(closed).toHaveBeenCalled();
    });
  });

  it('shows the camera message when the camera is blocked', async () => {
    authFake.unlockWithFace.mockRejectedValue(new AuthError('face-camera-blocked'));
    open();
    await flush();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain('camera is blocked');
  });

  describe('closing the window', () => {
    it('Cancel stops the scan, and the late "cancelled" answer shows nothing', async () => {
      let rejectScan: (error: unknown) => void = () => undefined;
      authFake.unlockWithFace.mockReturnValue(new Promise((_resolve, reject) => (rejectScan = reject)));
      open();
      await flush();
      const { signal } = authFake.unlockWithFace.mock.calls[0][0];

      buttonWithText('Cancel')?.click();
      rejectScan(new AuthError('cancelled'));
      await flush();

      expect(signal.aborted).toBe(true);
      expect(closed).toHaveBeenCalled();
      expect(element.querySelector('[role="alert"]')).toBeNull();
      expect(succeeded).not.toHaveBeenCalled();
    });

    it('the Escape key cancels', async () => {
      authFake.unlockWithFace.mockReturnValue(new Promise(() => undefined));
      open();
      await flush();

      element.querySelector('[role="dialog"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

      expect(closed).toHaveBeenCalled();
    });

    it('stops the scan when the window is destroyed', async () => {
      authFake.unlockWithFace.mockReturnValue(new Promise(() => undefined));
      open();
      await flush();
      const { signal } = authFake.unlockWithFace.mock.calls[0][0];

      fixture.destroy();

      expect(signal.aborted).toBe(true);
    });
  });

  describe('mode "enable"', () => {
    it('saves the face with the same live preview and says that face unlock is on', async () => {
      authFake.enableFaceUnlock.mockResolvedValue(undefined);
      open('enable');
      await flush();

      expect(authFake.enableFaceUnlock.mock.calls[0][0].preview).toBeInstanceOf(HTMLVideoElement);
      expect(authFake.unlockWithFace).not.toHaveBeenCalled();
      expect(element.textContent).toContain('Face unlock is on for this device');
      expect(element.textContent).not.toContain('Try 1 of 3');

      await flush(SUCCESS_PAUSE_MS);

      expect(succeeded).toHaveBeenCalledWith(undefined);
    });

    it('shows why the face was refused', async () => {
      authFake.enableFaceUnlock.mockRejectedValue(new AuthError('face-not-live'));
      open('enable');
      await flush();

      expect(element.textContent).toContain('We could not save your face');
      expect(element.querySelector('[role="alert"]')?.textContent).toContain('live person');
      expect(buttonWithText('Close')).toBeTruthy();
    });
  });
});
