import { RedisClient } from './client';
import { CacheType, getTTL } from './constants';
import { LoggerService } from '../logger';

/**
 * Cache-aside pattern helper for read-through caching
 */
export class CacheAside {
  private readonly redis: RedisClient;
  private readonly logger: LoggerService;

  constructor(redis: RedisClient, logger?: LoggerService) {
    this.redis = redis;
    this.logger = logger || new LoggerService({ serviceName: 'cache-aside' });
  }

  /**
   * Get value from cache, or fetch from source and cache the result
   */
  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    cacheType: CacheType
  ): Promise<T> {
    // Try cache first
    const cached = await this.redis.get(key);
    if (cached !== null) {
      this.logger.debug('Cache hit', { key, cacheType });
      return JSON.parse(cached) as T;
    }

    // Cache miss - fetch from source
    this.logger.debug('Cache miss', { key, cacheType });
    const value = await fetchFn();

    // Store in cache
    const ttl = getTTL(cacheType);
    await this.redis.set(key, JSON.stringify(value), ttl);

    return value;
  }

  /**
   * Invalidate a cache entry
   */
  async invalidate(key: string): Promise<void> {
    await this.redis.del(key);
    this.logger.debug('Cache invalidated', { key });
  }

  /**
   * Batch get-or-set for multiple keys
   */
  async batchGetOrSet<T>(
    keys: string[],
    fetchFn: (missingKeys: string[]) => Promise<Map<string, T>>,
    cacheType: CacheType
  ): Promise<Map<string, T>> {
    const results = new Map<string, T>();

    // Try to get all from cache
    const cached = await this.redis.mget(...keys);
    const missingKeys: string[] = [];

    cached.forEach((value, index) => {
      if (value !== null) {
        results.set(keys[index], JSON.parse(value) as T);
      } else {
        missingKeys.push(keys[index]);
      }
    });

    // Fetch missing from source
    if (missingKeys.length > 0) {
      const fetched = await fetchFn(missingKeys);
      const ttl = getTTL(cacheType);

      for (const [key, value] of fetched) {
        results.set(key, value);
        await this.redis.set(key, JSON.stringify(value), ttl);
      }
    }

    return results;
  }

  /**
   * Write-through helper: write to source and update cache simultaneously
   */
  async writeThrough<T>(
    key: string,
    value: T,
    writeFn: (value: T) => Promise<void>,
    cacheType: CacheType
  ): Promise<void> {
    // Write to source first
    await writeFn(value);

    // Then update cache
    const ttl = getTTL(cacheType);
    await this.redis.set(key, JSON.stringify(value), ttl);
    this.logger.debug('Write-through completed', { key, cacheType });
  }
}
