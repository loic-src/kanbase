interface Window {
  count: number;
  since: number;
}

/**
 * At most `max` requests per key within a window that starts at the first
 * one. Counters live in memory: fine for a single API instance.
 */
export class RequestLimit {
  private readonly windows = new Map<string, Window>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Counts a request: null when it may go on, else the seconds to wait. */
  take(key: string): number | null {
    const now = this.now();
    this.forgetOld(now);
    const window = this.windows.get(key) ?? { count: 0, since: now };
    if (window.count >= this.max)
      return Math.ceil((window.since + this.windowMs - now) / 1000);
    window.count += 1;
    this.windows.set(key, window);
    return null;
  }

  /** Uncounts a request that came to nothing. */
  giveBack(key: string): void {
    const window = this.windows.get(key);
    if (window && window.count > 0) window.count -= 1;
  }

  /** Starts over for a key. */
  reset(key: string): void {
    this.windows.delete(key);
  }

  /** Drops the windows that are over: memory stays bounded. */
  private forgetOld(now: number) {
    for (const [key, { since }] of this.windows)
      if (since + this.windowMs <= now) this.windows.delete(key);
  }
}
