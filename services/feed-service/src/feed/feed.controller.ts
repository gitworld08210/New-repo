import { Controller, Get, Query } from '@nestjs/common';
import { FeedService } from './feed.service';

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Get()
  async getFeed(
    @Query('userId') userId: string,
    @Query('mode') mode?: 'chronological' | 'algorithmic',
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string
  ) {
    return this.feedService.getFeed(userId, {
      mode: mode || 'chronological',
      cursor,
      limit: Number(limit) || 50,
    });
  }
}
