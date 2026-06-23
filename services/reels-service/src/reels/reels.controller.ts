import { Controller, Post, Get, Param, Body, Query } from '@nestjs/common';
import { ReelsService } from './reels.service';

@Controller('reels')
export class ReelsController {
  constructor(private readonly reelsService: ReelsService) {}

  @Post()
  async createReel(@Body() body: { userId: string; videoUrl: string; audioTrackId?: string; caption?: string; durationMs: number }) {
    return this.reelsService.createReel(body);
  }

  @Get(':id')
  async getReel(@Param('id') id: string) {
    return this.reelsService.getReel(id);
  }

  @Get('feed')
  async getReelsFeed(@Query('userId') userId: string, @Query('limit') limit?: string) {
    return this.reelsService.getReelsFeed(userId, Number(limit) || 20);
  }

  @Post(':id/like')
  async likeReel(@Param('id') reelId: string, @Body() body: { userId: string }) {
    return this.reelsService.likeReel(reelId, body.userId);
  }

  @Get(':id/view')
  async recordView(@Param('id') reelId: string, @Query('userId') userId: string) {
    return this.reelsService.recordView(reelId, userId);
  }
}
