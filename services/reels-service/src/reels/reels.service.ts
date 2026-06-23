import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  ResourceError,
  ResourceErrorCodes,
  BusinessLogicError,
  BusinessLogicErrorCodes,
} from '@social/shared';

const MAX_DURATION_MS = 90 * 1000; // 90 seconds
const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB

interface Reel {
  id: string;
  userId: string;
  videoUrl: string;
  hlsUrl?: string;
  thumbnailUrl?: string;
  audioTrackId?: string;
  caption?: string;
  durationMs: number;
  viewCount: number;
  likeCount: number;
  likes: Set<string>;
  views: Set<string>;
  createdAt: Date;
}

@Injectable()
export class ReelsService {
  private reels: Map<string, Reel> = new Map();

  async createReel(input: {
    userId: string;
    videoUrl: string;
    audioTrackId?: string;
    caption?: string;
    durationMs: number;
  }) {
    if (input.durationMs > MAX_DURATION_MS) {
      throw new BusinessLogicError(
        BusinessLogicErrorCodes.INVALID_MEDIA_DURATION,
        `Reel duration cannot exceed ${MAX_DURATION_MS / 1000} seconds`
      );
    }

    const reel: Reel = {
      id: randomUUID(),
      userId: input.userId,
      videoUrl: input.videoUrl,
      audioTrackId: input.audioTrackId,
      caption: input.caption,
      durationMs: input.durationMs,
      viewCount: 0,
      likeCount: 0,
      likes: new Set(),
      views: new Set(),
      createdAt: new Date(),
    };

    this.reels.set(reel.id, reel);

    return {
      id: reel.id,
      userId: reel.userId,
      videoUrl: reel.videoUrl,
      caption: reel.caption,
      durationMs: reel.durationMs,
      createdAt: reel.createdAt,
    };
  }

  async getReel(id: string) {
    const reel = this.reels.get(id);
    if (!reel) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Reel not found');
    }
    return {
      id: reel.id,
      userId: reel.userId,
      videoUrl: reel.videoUrl,
      hlsUrl: reel.hlsUrl,
      thumbnailUrl: reel.thumbnailUrl,
      audioTrackId: reel.audioTrackId,
      caption: reel.caption,
      durationMs: reel.durationMs,
      viewCount: reel.viewCount,
      likeCount: reel.likeCount,
      createdAt: reel.createdAt,
    };
  }

  async getReelsFeed(userId: string, limit: number = 20) {
    // In production: algorithmic feed based on engagement + interests
    const reels = Array.from(this.reels.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);

    return { data: reels.map((r) => ({ id: r.id, userId: r.userId, videoUrl: r.videoUrl, durationMs: r.durationMs })) };
  }

  async likeReel(reelId: string, userId: string) {
    const reel = this.reels.get(reelId);
    if (!reel) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Reel not found');
    }

    if (reel.likes.has(userId)) {
      reel.likes.delete(userId);
      reel.likeCount--;
      return { liked: false, likeCount: reel.likeCount };
    }

    reel.likes.add(userId);
    reel.likeCount++;
    return { liked: true, likeCount: reel.likeCount };
  }

  async recordView(reelId: string, userId: string) {
    const reel = this.reels.get(reelId);
    if (!reel) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Reel not found');
    }

    if (!reel.views.has(userId)) {
      reel.views.add(userId);
      reel.viewCount++;
    }

    return { viewCount: reel.viewCount };
  }
}
