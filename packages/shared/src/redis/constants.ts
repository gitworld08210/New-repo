/**
 * Redis TTL definitions (in seconds)
 */
export const REDIS_TTL = {
  SESSION: 86400,        // 24 hours
  PROFILE: 300,          // 5 minutes
  FEED: 60,              // 1 minute
  COUNTER_SHORT: 30,     // 30 seconds
  COUNTER_LONG: 60,      // 60 seconds
} as const;

/**
 * Redis key prefixes for namespacing
 */
export const REDIS_KEY_PREFIX = {
  SESSION: 'session:',
  PROFILE: 'profile:',
  FEED: 'feed:',
  COUNTER: 'counter:',
  USER: 'user:',
  POST: 'post:',
  FOLLOWER: 'follower:',
  FOLLOWING: 'following:',
  NOTIFICATION: 'notification:',
  PRESENCE: 'presence:',
  RATE_LIMIT: 'ratelimit:',
} as const;

/**
 * Cache type to TTL mapping
 */
export type CacheType = keyof typeof REDIS_TTL;

/**
 * Get TTL for a cache type
 */
export function getTTL(cacheType: CacheType): number {
  return REDIS_TTL[cacheType];
}
