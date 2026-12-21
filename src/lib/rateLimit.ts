interface RateBucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, RateBucket>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec?: number;
}

/**
 * Simple in-memory sliding-window rate limiter per client IP to protect
 * the server-side Gemini API quota.
 */
export function checkRateLimit(
  ip: string,
  now = Date.now(),
  maxPerMinute = 12,
  maxPerHour = 60
): RateLimitResult {
  const oneMinuteAgo = now - 60_000;
  const oneHourAgo = now - 3_600_000;

  const existing = ipBuckets.get(ip) ?? { timestamps: [] };
  const recentHour = existing.timestamps.filter((t) => t > oneHourAgo);
  const recentMinute = recentHour.filter((t) => t > oneMinuteAgo);

  if (recentMinute.length >= maxPerMinute) {
    const oldestInMin = recentMinute[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldestInMin + 60_000 - now) / 1000)
    );
    ipBuckets.set(ip, { timestamps: recentHour });
    return { allowed: false, retryAfterSec };
  }

  if (recentHour.length >= maxPerHour) {
    const oldestInHour = recentHour[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldestInHour + 3_600_000 - now) / 1000)
    );
    ipBuckets.set(ip, { timestamps: recentHour });
    return { allowed: false, retryAfterSec };
  }

  recentHour.push(now);
  ipBuckets.set(ip, { timestamps: recentHour });
  return { allowed: true };
}
