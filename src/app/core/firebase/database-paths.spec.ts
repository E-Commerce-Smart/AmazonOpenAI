import { describe, expect, it } from 'vitest';
import { databasePaths } from './database-paths';

describe('databasePaths', () => {
  it('builds the passkey paths', () => {
    expect(databasePaths.passkeys('user1')).toBe('passkeys/user1');
    expect(databasePaths.passkey('user1', 'abc-DEF_123')).toBe('passkeys/user1/abc-DEF_123');
    expect(databasePaths.passkeyChallenge('user1')).toBe('passkeyChallenges/user1');
  });

  it('refuses keys that Realtime Database does not allow', () => {
    expect(() => databasePaths.passkeys('')).toThrow();
    expect(() => databasePaths.passkeys('a/b')).toThrow();
    expect(() => databasePaths.passkey('user1', 'x.y')).toThrow();
    expect(() => databasePaths.passkey('user1', 'x$y')).toThrow();
    expect(() => databasePaths.passkey('user1', 'x[y]')).toThrow();
  });
});
