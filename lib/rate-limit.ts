import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

let redisClient: Redis | null = null;
let sessionLimiter: Ratelimit | null = null;
let ipLimiter: Ratelimit | null = null;

function getLimiters() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  if (!redisClient) {
    redisClient = new Redis({ url, token });
    sessionLimiter = new Ratelimit({
      redis: redisClient,
      limiter: Ratelimit.slidingWindow(20, "5 m"),
      prefix: "rl:session",
    });
    ipLimiter = new Ratelimit({
      redis: redisClient,
      limiter: Ratelimit.slidingWindow(60, "1 h"),
      prefix: "rl:ip",
    });
  }
  return { sessionLimiter: sessionLimiter!, ipLimiter: ipLimiter! };
}

export async function checkChatRateLimit(
  sessionId: string,
  ip: string,
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const limiters = getLimiters();
  if (!limiters) {
    // Local dev fallback when Upstash is not configured
    return { allowed: true };
  }

  const [sessionRes, ipRes] = await Promise.all([
    limiters.sessionLimiter.limit(sessionId),
    limiters.ipLimiter.limit(ip),
  ]);

  if (!sessionRes.success || !ipRes.success) {
    const resetMs = Math.max(sessionRes.reset, ipRes.reset) - Date.now();
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(resetMs / 1000)),
    };
  }

  return { allowed: true };
}
