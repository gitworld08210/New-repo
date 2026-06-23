import { Controller, Post, Get, Delete, Param, Body } from '@nestjs/common';
import { PostService } from './post.service';

@Controller('posts')
export class PostController {
  constructor(private readonly postService: PostService) {}

  @Post()
  async createPost(@Body() body: { userId: string; content: string; mediaUrls?: string[] }) {
    return this.postService.createPost(body.userId, body.content, body.mediaUrls);
  }

  @Get(':id')
  async getPost(@Param('id') id: string) {
    return this.postService.getPost(id);
  }

  @Delete(':id')
  async deletePost(@Param('id') id: string) {
    return this.postService.deletePost(id);
  }

  @Post(':id/like')
  async likePost(@Param('id') postId: string, @Body() body: { userId: string }) {
    return this.postService.likePost(postId, body.userId);
  }

  @Post(':id/comment')
  async commentOnPost(
    @Param('id') postId: string,
    @Body() body: { userId: string; content: string }
  ) {
    return this.postService.addComment(postId, body.userId, body.content);
  }
}
