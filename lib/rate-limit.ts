/**
 * Rate limiter — sliding window, per-key, with per-endpoint presets.
 *
 * Works in memory (fine for a single instance or dev). For multi-instance
 * production (e.g. Vercel with many serverless functions), add Upstash Redis:
 *   npm install @upstash/ratelimit @upstash/redis
 * and set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN in .env.
 * Then swap the limiter below for @upstash/ratelimit — the API stays identical.
 */

interface Window {
  timestamps: number[];
  blocked?: number; // absolute ms when block expires (for lockout)
}

const store = new Map<string, Window>();

// Clean stale entries every 5 minutes to prevent unbounded memory growth
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      const stale = entry.timestamps.every((t) => now - t > 60 * 60_000);
      if (stale && (!entry.blocked || now > entry.blocked)) store.delete(key);
    }
  }, 5 * 60_000);
}

export interface LimitConfig {
  /** Max requests allowed in the window */
  max: number;
  /** Window size in ms */
  windowMs: number;
  /**
   * After hitting the limit this many times in a row, block for blockMs.
   * Default: no block.
   */
  strikeMax?: number;
  blockMs?: number;
}

/** Per-endpoint presets */
export const LIMITS = {
  /** Registration: 5 attempts per hour — tight, bots hit this hard */
  register: { max: 5,   windowMs: 60 * 60_000, strikeMax: 3, blockMs: 24 * 60 * 60_000 },
  /** Posts: 20 per hour per user */
  post:     { max: 20,  windowMs: 60 * 60_000 },
  /** Reactions: 60 per minute */
  react:    { max: 60,  windowMs: 60_000 },
  /** Connections / follows: 30 per hour */
  connect:  { max: 30,  windowMs: 60 * 60_000 },
  /** Profile edits: 10 per hour */
  profile:  { max: 10,  windowMs: 60 * 60_000 },
  /** Username check: 30 per minute */
  lookup:   { max: 30,  windowMs: 60_000 },
  /** General read endpoints: 120 per minute */
  general:  { max: 120, windowMs: 60_000 },
} satisfies Record<string, LimitConfig>;

export type LimitKey = keyof typeof LIMITS;

export function rateLimit(
  identifier: string,
  preset: LimitKey | LimitConfig = 'general',
): { allowed: boolean; retryAfter: number } {
  const cfg: LimitConfig = typeof preset === 'string' ? LIMITS[preset] : preset;
  const now = Date.now();
  const storeKey = `${typeof preset === 'string' ? preset : 'custom'}:${identifier}`;

  const entry = store.get(storeKey) ?? { timestamps: [] };

  // Hard block still active?
  if (entry.blocked && now < entry.blocked) {
    return { allowed: false, retryAfter: Math.ceil((entry.blocked - now) / 1000) };
  }
  if (entry.blocked && now >= entry.blocked) {
    entry.blocked = undefined;
    entry.timestamps = [];
  }

  // Sliding window
  const recent = entry.timestamps.filter((t) => now - t < cfg.windowMs);

  if (recent.length >= cfg.max) {
    // Check if we should apply a lockout
    if (cfg.strikeMax && cfg.blockMs) {
      const strikes = recent.filter((t) => now - t < cfg.windowMs).length;
      if (strikes >= cfg.max * cfg.strikeMax) {
        entry.blocked = now + cfg.blockMs;
        store.set(storeKey, entry);
        return { allowed: false, retryAfter: Math.ceil(cfg.blockMs / 1000) };
      }
    }
    const oldest = recent[0];
    const retryAfter = Math.ceil((cfg.windowMs - (now - oldest)) / 1000);
    store.set(storeKey, { ...entry, timestamps: recent });
    return { allowed: false, retryAfter: Math.max(1, retryAfter) };
  }

  recent.push(now);
  store.set(storeKey, { ...entry, timestamps: recent });
  return { allowed: true, retryAfter: 0 };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

/** Convenience: build identifier from IP + optional user ID for auth'd routes */
export function makeId(ip: string, userId?: string): string {
  return userId ? `user:${userId}` : `ip:${ip}`;
}
