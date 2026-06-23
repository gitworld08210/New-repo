import { Injectable } from '@nestjs/common';
import { KAFKA_TOPICS, CONSUMER_GROUPS } from '@social/shared';
import { SearchService, SearchType } from './search.service';

/**
 * Kafka consumer that indexes new content into Elasticsearch.
 * Subscribes to user.created, post.created, and hashtag-related events.
 */
@Injectable()
export class IndexerService {
  constructor(private readonly searchService: SearchService) {}

  /**
   * Handle user.created events
   */
  async handleUserCreated(event: { userId: string; username: string; displayName: string }): Promise<void> {
    await this.searchService.indexDocument(event.userId, 'users', event.username, {
      title: event.displayName,
      subtitle: `@${event.username}`,
    });
  }

  /**
   * Handle user.updated events
   */
  async handleUserUpdated(event: { userId: string; username: string; displayName: string }): Promise<void> {
    await this.searchService.indexDocument(event.userId, 'users', event.username, {
      title: event.displayName,
      subtitle: `@${event.username}`,
    });
  }

  /**
   * Handle post.created events
   */
  async handlePostCreated(event: { postId: string; content: string; userId: string }): Promise<void> {
    await this.searchService.indexDocument(event.postId, 'posts', event.content, {
      title: event.content.substring(0, 100),
      subtitle: `by ${event.userId}`,
    });

    // Extract and index hashtags
    const hashtags = event.content.match(/#\w+/g) || [];
    for (const tag of hashtags) {
      const tagId = `hashtag:${tag.toLowerCase()}`;
      await this.searchService.indexDocument(tagId, 'hashtags', tag.toLowerCase(), {
        title: tag,
      });
    }
  }

  /**
   * Handle content deletion
   */
  async handleContentDeleted(event: { entityId: string }): Promise<void> {
    await this.searchService.removeDocument(event.entityId);
  }

  /**
   * Get the consumer group ID for this service
   */
  getConsumerGroupId(): string {
    return CONSUMER_GROUPS.SEARCH_SERVICE;
  }

  /**
   * Get topics this service subscribes to
   */
  getSubscribedTopics(): string[] {
    return [
      KAFKA_TOPICS.USER_CREATED,
      KAFKA_TOPICS.USER_UPDATED,
      KAFKA_TOPICS.POST_CREATED,
      KAFKA_TOPICS.POST_DELETED,
    ];
  }
}
