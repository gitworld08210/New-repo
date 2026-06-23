import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ResourceError, ResourceErrorCodes } from '@social/shared';

const STORY_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

interface Story {
  id: string;
  userId: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption?: string;
  closeFriendsOnly: boolean;
  viewers: Set<string>;
  createdAt: Date;
  expiresAt: Date;
}

@Injectable()
export class StoriesService {
  private stories: Map<string, Story> = new Map();
  private closeFriendsLists: Map<string, Set<string>> = new Map(); // userId -> friendIds

  async createStory(input: {
    userId: string;
    mediaUrl: string;
    mediaType: 'image' | 'video';
    caption?: string;
    closeFriendsOnly?: boolean;
  }) {
    const now = new Date();
    const story: Story = {
      id: randomUUID(),
      userId: input.userId,
      mediaUrl: input.mediaUrl,
      mediaType: input.mediaType,
      caption: input.caption,
      closeFriendsOnly: input.closeFriendsOnly || false,
      viewers: new Set(),
      createdAt: now,
      expiresAt: new Date(now.getTime() + STORY_EXPIRY_MS),
    };

    this.stories.set(story.id, story);
    return {
      id: story.id,
      userId: story.userId,
      mediaUrl: story.mediaUrl,
      expiresAt: story.expiresAt,
    };
  }

  async getStoriesFeed(userId: string) {
    const activeStories: Story[] = [];
    const now = new Date();

    for (const story of this.stories.values()) {
      if (story.expiresAt > now) {
        // Filter out close-friends-only stories if viewer is not in the list
        if (story.closeFriendsOnly) {
          const closeFriends = this.closeFriendsLists.get(story.userId);
          if (!closeFriends?.has(userId) && story.userId !== userId) {
            continue;
          }
        }
        activeStories.push(story);
      }
    }

    // Group by user
    const grouped = new Map<string, Story[]>();
    for (const story of activeStories) {
      if (!grouped.has(story.userId)) {
        grouped.set(story.userId, []);
      }
      grouped.get(story.userId)!.push(story);
    }

    return Array.from(grouped.entries()).map(([userId, stories]) => ({
      userId,
      stories: stories.map((s) => ({
        id: s.id,
        mediaUrl: s.mediaUrl,
        mediaType: s.mediaType,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
      })),
    }));
  }

  async getViewers(storyId: string) {
    const story = this.stories.get(storyId);
    if (!story) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Story not found');
    }
    return { viewers: Array.from(story.viewers), count: story.viewers.size };
  }

  async recordView(storyId: string, viewerId: string) {
    const story = this.stories.get(storyId);
    if (!story) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Story not found');
    }
    story.viewers.add(viewerId);
    return { viewCount: story.viewers.size };
  }

  async updateCloseFriendsList(userId: string, friendIds: string[]) {
    this.closeFriendsLists.set(userId, new Set(friendIds));
    return { success: true };
  }
}
