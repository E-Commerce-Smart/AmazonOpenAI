const ONE_HOUR_MS = 60 * 60 * 1000;
export const MAX_EMAILS_PER_HOUR = 20;

/** Simple limit per user: at most MAX_EMAILS_PER_HOUR e-mails in the last hour.
 *  It lives in the memory of one server instance, which is enough as a first protection against spam. */
export class RateLimiter {
  private readonly sentAt = new Map<string, number[]>();

  constructor(
    private readonly maxPerHour: number = MAX_EMAILS_PER_HOUR,
    private readonly now: () => number = Date.now,
  ) {}

  /** Returns true and counts the e-mail when the user may still send; false when the limit is reached. */
  tryConsume(userId: string): boolean {
    const currentTime = this.now();
    const recent = (this.sentAt.get(userId) ?? []).filter((time) => currentTime - time < ONE_HOUR_MS);
    if (recent.length >= this.maxPerHour) {
      this.sentAt.set(userId, recent);
      return false;
    }
    recent.push(currentTime);
    this.sentAt.set(userId, recent);
    return true;
  }
}
