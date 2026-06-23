import { Controller, Post, Get, Param, Body, Query } from '@nestjs/common';
import { StoriesService } from './stories.service';

@Controller('stories')
export class StoriesController {
  constructor(private readonly storiesService: StoriesService) {}

  @Post()
  async createStory(@Body() body: {
    userId: string;
    mediaUrl: string;
    mediaType: 'image' | 'video';
    caption?: string;
    closeFriendsOnly?: boolean;
  }) {
    return this.storiesService.createStory(body);
  }

  @Get('feed')
  async getStoriesFeed(@Query('userId') userId: string) {
    return this.storiesService.getStoriesFeed(userId);
  }

  @Get(':id/viewers')
  async getViewers(@Param('id') storyId: string) {
    return this.storiesService.getViewers(storyId);
  }
}
