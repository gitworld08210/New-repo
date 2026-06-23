import { Injectable } from '@nestjs/common';
import { REDIS_TTL } from '@social/shared';

interface FeedItem {
  postId: string;
  userId: string;
  content: string;
  createdAt: Date;
  score?: number;
}

interface FeedOptions {
  mode: 'chronological' | 'algorithmic';
  cursor?: string;
  limit: number;
}

/**
 * Feed service with fan-out on write for users with <10K followers,
 * fan-out on read for celebrities. Redis-cached feed with 1min TTL.
 */
@Injectable()
export class FeedService {
  private static readonly CELEBRITY_THRESHOLD = 10000;
  private static readonly FEED_CACHE_TTL = REDIS_TTL.FEED; // 60 seconds

  // In-memory feed cache (replace with Redis in production)
  private feedCache: Map<string, { items: FeedItem[]; expiresAt: number }> = new Map();

  async getFeed(userId: string, options: FeedOptions) {
    const cacheKey = `feed:${userId}:${options.mode}`;

    // Check cache
    const cached = this.feedCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        data: cached.items.slice(0, options.limit),
        pagination: { hasNext: cached.items.length > options.limit },
        mode: options.mode,
        cached: true,
      };
    }

    // Build feed (in production, this queries the database or Redis sorted sets)
    const feedItems = await this.buildFeed(userId, options);

    // Cache result
    this.feedCache.set(cacheKey, {
      items: feedItems,
      expiresAt: Date.now() + FeedService.FEED_CACHE_TTL * 1000,
    });

    return {
      data: feedItems.slice(0, options.limit),
      pagination: { hasNext: feedItems.length > options.limit },
      mode: options.mode,
      cached: false,
    };
  }

  private async buildFeed(userId: string, options: FeedOptions): Promise<FeedItem[]> {
    // Placeholder: in production, this would:
    // - For chronological: get posts from followed users sorted by time
    // - For algorithmic: apply engagement scoring + recency + relationship strength
    return [];
  }

  /**
   * Fan-out on write: Push post to followers' feeds
   * Used for users with fewer than 10K followers
   */
  async fanOutOnWrite(authorId: string, postId: string, followerIds: string[]): Promise<void> {
    if (followerIds.length >= FeedService.CELEBRITY_THRESHOLD) {
      // Celebrity: skip fan-out on write, use fan-out on read
      return;
    }

    // Push to each follower's feed cache
    for (const followerId of followerIds) {
      const cacheKey = `feed:${followerId}:chronological`;
      const cached = this.feedCache.get(cacheKey);
      if (cached) {
        cached.items.unshift({
          postId,
          userId: authorId,
          content: '',
          createdAt: new Date(),
        });
      }
    }
  }

  /**
   * Invalidate feed cache for a user
   */
  async invalidateFeed(userId: string): Promise<void> {
    this.feedCache.delete(`feed:${userId}:chronological`);
    this.feedCache.delete(`feed:${userId}:algorithmic`);
  }
}
