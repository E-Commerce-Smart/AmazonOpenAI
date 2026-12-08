// OWNER: Wadea (wadea) — "no more than N calls per window, per user". It lives in memory, so it protects against
// accidental spamming from one browser tab. It is NOT real security (a server must do that when we have one).
export class RateLimiter {
  private readonly callTimes = new Map<string, number[]>();

  constructor(
    private readonly maxCalls: number,
    private readonly windowMs: number,
  ) {}

  /** Returns true and counts the call when the user is allowed; returns false when the limit is reached. */
  tryTake(userKey: string, now: number = Date.now()): boolean {
    const recentCalls = (this.callTimes.get(userKey) ?? []).filter((time) => now - time < this.windowMs);
    if (recentCalls.length >= this.maxCalls) {
      this.callTimes.set(userKey, recentCalls);
      return false;
    }
    recentCalls.push(now);
    this.callTimes.set(userKey, recentCalls);
    return true;
  }
}
