import { createHash } from 'node:crypto';

export class AuthOperationError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfterSeconds = 0,
  ) {
    super(message);
  }
}
/** Process-local protection complements Supabase limits; use a shared edge limiter for replicas. */
class AuthRateLimiter {
  private entries = new Map<string, { until: number; next: number; count: number }>();
  private resetGrants = new Map<string, number>();
  clear() {
    this.entries.clear();
    this.resetGrants.clear();
  }
  lockReset(tokenHash: string, expiresAt: number) {
    for (const [key, expires] of this.resetGrants)
      if (expires <= Date.now()) this.resetGrants.delete(key);
    if (this.resetGrants.has(tokenHash))
      throw new AuthOperationError(
        401,
        'This reset link has already been used. Request a new one.',
      );
    if (this.resetGrants.size >= 10000)
      throw new AuthOperationError(503, 'Password updates are temporarily unavailable.');
    this.resetGrants.set(tokenHash, expiresAt);
  }
  releaseReset(tokenHash: string) {
    this.resetGrants.delete(tokenHash);
  }
  reserve(group: string, email: string) {
    const now = Date.now();
    for (const [key, entry] of this.entries) if (entry.until <= now) this.entries.delete(key);
    const key = createHash('sha256')
      .update(group + ':' + email.toLowerCase())
      .digest('hex');
    const entry = this.entries.get(key);
    if (entry && (entry.next > now || entry.count >= 5)) {
      const seconds = Math.ceil(((entry.count >= 5 ? entry.until : entry.next) - now) / 1000);
      throw new AuthOperationError(429, 'Please wait before requesting another email.', seconds);
    }
    if (!entry && this.entries.size >= 10000)
      throw new AuthOperationError(503, 'Account requests are temporarily unavailable.');
    this.entries.set(key, {
      until: entry?.until ?? now + 3600000,
      next: now + 60000,
      count: (entry?.count ?? 0) + 1,
    });
  }
}
export const authRateLimiter = new AuthRateLimiter();
