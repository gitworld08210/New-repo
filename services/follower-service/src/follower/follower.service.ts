import { Injectable } from '@nestjs/common';
import {
  BusinessLogicError,
  BusinessLogicErrorCodes,
  ResourceError,
  ResourceErrorCodes,
} from '@social/shared';
import { CountersService } from './counters.service';

interface FollowRelation {
  id: string;
  followerId: string;
  followingId: string;
  status: 'active' | 'pending';
  createdAt: Date;
}

@Injectable()
export class FollowerService {
  // In-memory store for demonstration
  private follows: Map<string, FollowRelation> = new Map();

  constructor(private readonly countersService: CountersService) {}

  async follow(followerId: string, followingId: string) {
    if (followerId === followingId) {
      throw new BusinessLogicError(
        BusinessLogicErrorCodes.INVALID_ACTION,
        'Cannot follow yourself'
      );
    }

    // Check if already following
    const existingKey = `${followerId}:${followingId}`;
    if (this.follows.has(existingKey)) {
      throw new BusinessLogicError(
        BusinessLogicErrorCodes.ALREADY_DONE,
        'Already following this user'
      );
    }

    const relation: FollowRelation = {
      id: existingKey,
      followerId,
      followingId,
      status: 'active',
      createdAt: new Date(),
    };

    this.follows.set(existingKey, relation);

    // Update counters
    await this.countersService.incrementFollowers(followingId);
    await this.countersService.incrementFollowing(followerId);

    return { success: true, status: 'active' };
  }

  async unfollow(followerId: string, followingId: string) {
    const key = `${followerId}:${followingId}`;
    const relation = this.follows.get(key);

    if (!relation) {
      throw new ResourceError(
        ResourceErrorCodes.NOT_FOUND,
        'Follow relationship not found'
      );
    }

    this.follows.delete(key);

    // Update counters
    await this.countersService.decrementFollowers(followingId);
    await this.countersService.decrementFollowing(followerId);

    return { success: true };
  }

  async getFollowers(userId: string, limit: number = 50, cursor?: string) {
    const followers: FollowRelation[] = [];
    for (const relation of this.follows.values()) {
      if (relation.followingId === userId && relation.status === 'active') {
        followers.push(relation);
      }
    }

    return {
      data: followers.slice(0, limit).map((f) => ({ userId: f.followerId, since: f.createdAt })),
      pagination: { hasNext: followers.length > limit },
    };
  }

  async getFollowing(userId: string, limit: number = 50, cursor?: string) {
    const following: FollowRelation[] = [];
    for (const relation of this.follows.values()) {
      if (relation.followerId === userId && relation.status === 'active') {
        following.push(relation);
      }
    }

    return {
      data: following.slice(0, limit).map((f) => ({ userId: f.followingId, since: f.createdAt })),
      pagination: { hasNext: following.length > limit },
    };
  }

  async getCounts(userId: string) {
    const followers = await this.countersService.getFollowerCount(userId);
    const following = await this.countersService.getFollowingCount(userId);
    return { userId, followers, following };
  }

  async getMutualFollowers(userId1: string, userId2: string): Promise<string[]> {
    const followers1 = new Set<string>();
    const followers2 = new Set<string>();

    for (const relation of this.follows.values()) {
      if (relation.followingId === userId1) followers1.add(relation.followerId);
      if (relation.followingId === userId2) followers2.add(relation.followerId);
    }

    return Array.from(followers1).filter((id) => followers2.has(id));
  }
}
