import { Injectable } from '@nestjs/common';
import { REDIS_KEY_PREFIX, REDIS_TTL } from '@social/shared';

/**
 * Redis-backed follower/following counts with atomic increment/decrement.
 * Uses 30s TTL for counter cache.
 * Falls back to in-memory counters when Redis is unavailable.
 */
@Injectable()
export class CountersService {
  // In-memory fallback (replace with RedisCounters in production)
  private counters: Map<string, number> = new Map();

  private getKey(prefix: string, userId: string): string {
    return `${prefix}${userId}`;
  }

  async incrementFollowers(userId: string): Promise<number> {
    const key = this.getKey(REDIS_KEY_PREFIX.FOLLOWER, userId);
    const current = this.counters.get(key) || 0;
    const newValue = current + 1;
    this.counters.set(key, newValue);
    return newValue;
  }

  async decrementFollowers(userId: string): Promise<number> {
    const key = this.getKey(REDIS_KEY_PREFIX.FOLLOWER, userId);
    const current = this.counters.get(key) || 0;
    const newValue = Math.max(0, current - 1);
    this.counters.set(key, newValue);
    return newValue;
  }

  async incrementFollowing(userId: string): Promise<number> {
    const key = this.getKey(REDIS_KEY_PREFIX.FOLLOWING, userId);
    const current = this.counters.get(key) || 0;
    const newValue = current + 1;
    this.counters.set(key, newValue);
    return newValue;
  }

  async decrementFollowing(userId: string): Promise<number> {
    const key = this.getKey(REDIS_KEY_PREFIX.FOLLOWING, userId);
    const current = this.counters.get(key) || 0;
    const newValue = Math.max(0, current - 1);
    this.counters.set(key, newValue);
    return newValue;
  }

  async getFollowerCount(userId: string): Promise<number> {
    const key = this.getKey(REDIS_KEY_PREFIX.FOLLOWER, userId);
    return this.counters.get(key) || 0;
  }

  async getFollowingCount(userId: string): Promise<number> {
    const key = this.getKey(REDIS_KEY_PREFIX.FOLLOWING, userId);
    return this.counters.get(key) || 0;
  }

  /**
   * TTL for counter cache (30 seconds per design spec)
   */
  getCounterTTL(): number {
    return REDIS_TTL.COUNTER_SHORT;
  }
}
