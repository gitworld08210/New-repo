import { RedisClient } from './client';
import { REDIS_TTL } from './constants';
import { LoggerService } from '../logger';

/**
 * Atomic counter primitives backed by Redis.
 * Used for follower/following/post/like counts.
 */
export class RedisCounters {
  private readonly redis: RedisClient;
  private readonly logger: LoggerService;

  constructor(redis: RedisClient, logger?: LoggerService) {
    this.redis = redis;
    this.logger = logger || new LoggerService({ serviceName: 'redis-counters' });
  }

  /**
   * Increment a counter atomically
   */
  async increment(key: string, ttlSeconds: number = REDIS_TTL.COUNTER_SHORT): Promise<number> {
    const value = await this.redis.incr(key);
    await this.redis.expire(key, ttlSeconds);
    return value;
  }

  /**
   * Decrement a counter atomically (minimum value 0)
   */
  async decrement(key: string, ttlSeconds: number = REDIS_TTL.COUNTER_SHORT): Promise<number> {
    const value = await this.redis.decr(key);
    await this.redis.expire(key, ttlSeconds);
    // Ensure counter doesn't go below 0
    if (value < 0) {
      await this.redis.set(key, '0', ttlSeconds);
      return 0;
    }
    return value;
  }

  /**
   * Get the current count for a key
   */
  async getCount(key: string): Promise<number> {
    const value = await this.redis.get(key);
    return value ? parseInt(value, 10) : 0;
  }

  /**
   * Get counts for multiple keys at once
   */
  async getMultipleCounts(keys: string[]): Promise<Map<string, number>> {
    const values = await this.redis.mget(...keys);
    const result = new Map<string, number>();

    keys.forEach((key, index) => {
      result.set(key, values[index] ? parseInt(values[index]!, 10) : 0);
    });

    return result;
  }

  /**
   * Reset a counter to 0
   */
  async resetCounter(key: string): Promise<void> {
    await this.redis.del(key);
    this.logger.debug('Counter reset', { key });
  }

  /**
   * Set a counter to a specific value
   */
  async setCount(key: string, value: number, ttlSeconds: number = REDIS_TTL.COUNTER_SHORT): Promise<void> {
    await this.redis.set(key, value.toString(), ttlSeconds);
  }

  /**
   * Increment a hash field counter
   */
  async incrementField(key: string, field: string, increment: number = 1): Promise<number> {
    return await this.redis.hincrby(key, field, increment);
  }
}
