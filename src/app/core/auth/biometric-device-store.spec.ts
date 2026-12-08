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
    store.save({ uid: 'uid-1', credentialId: 'credential-1', isLocked: true });

    expect(store.read()).toEqual({ uid: 'uid-1', credentialId: 'credential-1', isLocked: true });
  });

  it('forgets the device', () => {
    store.save({ uid: 'uid-1', credentialId: 'credential-1', isLocked: false });

    store.clear();

    expect(store.read()).toBeNull();
  });

  it.each([['not json at all'], ['"just text"'], ['{"uid":1}'], ['{"uid":"a","credentialId":"b"}'], ['null']])(
    'ignores edited or broken storage: %s',
    (text) => {
      localStorage.setItem(KEY, text);

      expect(store.read()).toBeNull();
    },
  );
});
