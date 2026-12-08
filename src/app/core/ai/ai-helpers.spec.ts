import { describe, expect, it } from 'vitest';
import { fitInside } from './ai-image';
import { extractJson } from './ai-json';
import { RateLimiter } from './rate-limiter';

describe('RateLimiter', () => {
  it('allows the calls inside the limit and blocks the next one', () => {
    const limiter = new RateLimiter(3, 60_000);
    expect(limiter.tryTake('user-1', 0)).toBe(true);
    expect(limiter.tryTake('user-1', 1)).toBe(true);
    expect(limiter.tryTake('user-1', 2)).toBe(true);
    expect(limiter.tryTake('user-1', 3)).toBe(false);
  });

  it('allows calls again after the window has passed', () => {
    const limiter = new RateLimiter(1, 1000);
    expect(limiter.tryTake('user-1', 0)).toBe(true);
    expect(limiter.tryTake('user-1', 500)).toBe(false);
    expect(limiter.tryTake('user-1', 1001)).toBe(true);
  });

  it('counts every user separately', () => {
    const limiter = new RateLimiter(1, 60_000);
    expect(limiter.tryTake('user-1', 0)).toBe(true);
    expect(limiter.tryTake('user-2', 0)).toBe(true);
  });
});

describe('fitInside', () => {
  it('shrinks the longest side to the maximum and keeps the shape', () => {
    expect(fitInside(4000, 2000, 1000)).toEqual({ width: 1000, height: 500 });
    expect(fitInside(1000, 3000, 1000)).toEqual({ width: 333, height: 1000 });
  });

  it('never makes a small image bigger', () => {
    expect(fitInside(300, 200, 1024)).toEqual({ width: 300, height: 200 });
  });
});

describe('extractJson', () => {
  it('reads plain JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  it('reads JSON inside code fences and surrounding text', () => {
    expect(extractJson('Here you go:\n```json\n{"a":1,"b":[2]}\n```\nBye')).toEqual({ a: 1, b: [2] });
  });

  it('returns null when there is no JSON', () => {
    expect(extractJson('no json here')).toBeNull();
    expect(extractJson(undefined)).toBeNull();
    expect(extractJson('{broken')).toBeNull();
  });
});
