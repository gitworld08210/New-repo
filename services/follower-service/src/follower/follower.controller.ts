import { Controller, Post, Delete, Get, Param, Query } from '@nestjs/common';
import { FollowerService } from './follower.service';

@Controller('users')
export class FollowerController {
  constructor(private readonly followerService: FollowerService) {}

  @Post(':id/follow')
  async follow(@Param('id') targetUserId: string) {
    // In production, extract current user from JWT
    const currentUserId = 'current-user-placeholder';
    return this.followerService.follow(currentUserId, targetUserId);
  }

  @Delete(':id/follow')
  async unfollow(@Param('id') targetUserId: string) {
    const currentUserId = 'current-user-placeholder';
    return this.followerService.unfollow(currentUserId, targetUserId);
  }

  @Get(':id/followers')
  async getFollowers(
    @Param('id') userId: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string
  ) {
    return this.followerService.getFollowers(userId, Number(limit) || 50, cursor);
  }

  @Get(':id/following')
  async getFollowing(
    @Param('id') userId: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string
  ) {
    return this.followerService.getFollowing(userId, Number(limit) || 50, cursor);
  }

  @Get(':id/counts')
  async getCounts(@Param('id') userId: string) {
    return this.followerService.getCounts(userId);
  }
}
