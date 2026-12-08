import { beforeEach, describe, expect, it } from 'vitest';
import { BiometricDeviceStore } from './biometric-device-store';

const KEY = 'smart-event.biometric-device';

describe('BiometricDeviceStore', () => {
  let store: BiometricDeviceStore;

  beforeEach(() => {
    localStorage.clear();
    store = new BiometricDeviceStore();
  });

  it('has nothing saved at the start', () => {
    expect(store.read()).toBeNull();
  });

  it('saves and reads the device', () => {
    store.save({ uid: 'uid-1', credentialId: 'credential-1', hasFace: true, isLocked: true });

    expect(store.read()).toEqual({ uid: 'uid-1', credentialId: 'credential-1', hasFace: true, isLocked: true });
  });

  it('forgets the device', () => {
    store.save({ uid: 'uid-1', credentialId: 'credential-1', hasFace: false, isLocked: false });

    store.clear();

    expect(store.read()).toBeNull();
  });

  it('saves a face-only device (no passkey)', () => {
    store.save({ uid: 'uid-1', credentialId: null, hasFace: true, isLocked: false });

    expect(store.read()).toEqual({ uid: 'uid-1', credentialId: null, hasFace: true, isLocked: false });
  });

  it('reads a record saved before face unlock existed as "no face"', () => {
    localStorage.setItem(KEY, JSON.stringify({ uid: 'uid-1', credentialId: 'credential-1', isLocked: false }));

    expect(store.read()).toEqual({ uid: 'uid-1', credentialId: 'credential-1', hasFace: false, isLocked: false });
  });

  it.each([['not json at all'], ['"just text"'], ['{"uid":1}'], ['{"uid":"a","credentialId":"b"}'], ['{"uid":"a","credentialId":5,"isLocked":false}'], ['null']])(
    'ignores edited or broken storage: %s',
    (text) => {
      localStorage.setItem(KEY, text);

      expect(store.read()).toBeNull();
    },
  );
});
