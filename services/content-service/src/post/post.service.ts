import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ResourceError, ResourceErrorCodes, BusinessLogicError, BusinessLogicErrorCodes } from '@social/shared';

interface PostEntity {
  id: string;
  userId: string;
  content: string;
  mediaUrls: string[];
  likes: Set<string>;
  comments: Array<{ id: string; userId: string; content: string; createdAt: Date }>;
  createdAt: Date;
  deletedAt?: Date;
}

@Injectable()
export class PostService {
  private posts: Map<string, PostEntity> = new Map();

  async createPost(userId: string, content: string, mediaUrls?: string[]) {
    const post: PostEntity = {
      id: randomUUID(),
      userId,
      content,
      mediaUrls: mediaUrls || [],
      likes: new Set(),
      comments: [],
      createdAt: new Date(),
    };
    this.posts.set(post.id, post);
    return { id: post.id, userId, content, mediaUrls: post.mediaUrls, createdAt: post.createdAt };
  }

  async getPost(id: string) {
    const post = this.posts.get(id);
    if (!post || post.deletedAt) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Post not found');
    }
    return {
      id: post.id,
      userId: post.userId,
      content: post.content,
      mediaUrls: post.mediaUrls,
      likeCount: post.likes.size,
      commentCount: post.comments.length,
      createdAt: post.createdAt,
    };
  }

  async deletePost(id: string) {
    const post = this.posts.get(id);
    if (!post || post.deletedAt) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Post not found');
    }
    post.deletedAt = new Date();
    return { success: true };
  }

  async likePost(postId: string, userId: string) {
    const post = this.posts.get(postId);
    if (!post || post.deletedAt) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Post not found');
    }
    if (post.likes.has(userId)) {
      // Unlike
      post.likes.delete(userId);
      return { liked: false, likeCount: post.likes.size };
    }
    post.likes.add(userId);
    return { liked: true, likeCount: post.likes.size };
  }

  async addComment(postId: string, userId: string, content: string) {
    const post = this.posts.get(postId);
    if (!post || post.deletedAt) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Post not found');
    }
    const comment = { id: randomUUID(), userId, content, createdAt: new Date() };
    post.comments.push(comment);
    return comment;
  }
}
