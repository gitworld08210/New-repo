import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { RateLimitError, RateLimitErrorCodes } from '@social/shared';

/**
 * Token bucket rate limiter
 * - 100 reads/min (GET requests)
 * - 30 writes/min (POST, PUT, PATCH, DELETE)
 * - 10 uploads/min (multipart requests)
 */
interface TokenBucket {
  tokens: number;
  lastRefill: number;
}

const RATE_LIMITS = {
  read: { maxTokens: 100, refillRate: 100, windowMs: 60000 },
  write: { maxTokens: 30, refillRate: 30, windowMs: 60000 },
  upload: { maxTokens: 10, refillRate: 10, windowMs: 60000 },
} as const;

@Injectable()
export class RateLimiterMiddleware implements NestMiddleware {
  private buckets: Map<string, TokenBucket> = new Map();

  use(req: Request, res: Response, next: NextFunction): void {
    const clientId = this.getClientId(req);
    const requestType = this.getRequestType(req);
    const limit = RATE_LIMITS[requestType];
    const bucketKey = `${clientId}:${requestType}`;

    const bucket = this.getOrCreateBucket(bucketKey, limit.maxTokens);
    this.refillBucket(bucket, limit.refillRate, limit.windowMs);

    if (bucket.tokens <= 0) {
      const retryAfter = Math.ceil(limit.windowMs / 1000);
      res.setHeader('Retry-After', retryAfter.toString());
      res.setHeader('X-RateLimit-Limit', limit.maxTokens.toString());
      res.setHeader('X-RateLimit-Remaining', '0');

      throw new RateLimitError(
        RateLimitErrorCodes.TOO_MANY_REQUESTS,
        'Rate limit exceeded',
        { requestType, limit: limit.maxTokens },
        undefined,
        retryAfter
      );
    }

    bucket.tokens--;
    res.setHeader('X-RateLimit-Limit', limit.maxTokens.toString());
    res.setHeader('X-RateLimit-Remaining', Math.floor(bucket.tokens).toString());

    next();
  }

  private getClientId(req: Request): string {
    return (req.headers['x-forwarded-for'] as string) || req.ip || 'unknown';
  }

  private getRequestType(req: Request): 'read' | 'write' | 'upload' {
    if (req.headers['content-type']?.includes('multipart/form-data')) {
      return 'upload';
    }
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      return 'read';
    }
    return 'write';
  }

  private getOrCreateBucket(key: string, maxTokens: number): TokenBucket {
    if (!this.buckets.has(key)) {
      this.buckets.set(key, { tokens: maxTokens, lastRefill: Date.now() });
    }
    return this.buckets.get(key)!;
  }

  private refillBucket(bucket: TokenBucket, refillRate: number, windowMs: number): void {
    const now = Date.now();
    const elapsed = now - bucket.lastRefill;
    const tokensToAdd = (elapsed / windowMs) * refillRate;

    bucket.tokens = Math.min(bucket.tokens + tokensToAdd, refillRate);
    bucket.lastRefill = now;
  }
}
