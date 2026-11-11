import { Context, Next } from 'hono';

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

interface RateLimiterOptions {
  windowMs: number;
  max: number;
  message?: string;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const {
    windowMs,
    max,
    message = 'Too many requests. Please slow down and try again shortly.',
  } = options;

  const hits = new Map<string, RateLimitRecord>();

  // Automated memory garbage collection every 5 minutes to prevent memory leak
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of hits.entries()) {
      if (record.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, 5 * 60 * 1000);

  // Unref timer so it does not keep process alive during tests/shutdown
  if (cleanupInterval.unref) {
    cleanupInterval.unref();
  }

  return async (c: Context, next: Next) => {
    // Determine client IP safely from reverse proxy or headers
    const forwarded = c.req.header('x-forwarded-for');
    const cfIp = c.req.header('cf-connecting-ip');
    const clientIp = cfIp || (forwarded ? forwarded.split(',')[0].trim() : '127.0.0.1');

    const key = `${c.req.path}:${clientIp}`;
    const now = Date.now();
    let record = hits.get(key);

    if (!record || record.resetAt <= now) {
      record = { count: 1, resetAt: now + windowMs };
      hits.set(key, record);
    } else {
      record.count += 1;
    }

    const remaining = Math.max(0, max - record.count);
    const resetSeconds = Math.ceil((record.resetAt - now) / 1000);

    c.header('X-RateLimit-Limit', max.toString());
    c.header('X-RateLimit-Remaining', remaining.toString());
    c.header('X-RateLimit-Reset', resetSeconds.toString());

    if (record.count > max) {
      c.header('Retry-After', resetSeconds.toString());
      return c.json(
        {
          error: 'RATE_LIMIT_EXCEEDED',
          message,
          retryAfterSeconds: resetSeconds,
        },
        429
      );
    }

    await next();
  };
}

// Pre-configured rate limiters
export const globalApiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 180, // 180 requests per minute
  message: 'Global API throughput exceeded. Please slow down.',
});

export const authStrictRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 15, // 15 login/auth attempts per minute
  message: 'Too many authentication attempts. Please wait 60 seconds before trying again.',
});

export const uploadRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // 20 file uploads per minute
  message: 'Upload rate limit exceeded. Please wait a moment before uploading more files.',
});
