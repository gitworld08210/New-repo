import { KAFKA_TOPICS, CONSUMER_GROUPS } from '@social/shared';
import { FeedService } from './feed.service';

/**
 * Kafka consumer worker that builds feeds on post creation events.
 * Listens to post.created events and fans out to follower feeds.
 */
export class FeedWorker {
  private readonly feedService: FeedService;
  private isRunning = false;

  constructor(feedService: FeedService) {
    this.feedService = feedService;
  }

  /**
   * Start the feed worker - consumes Kafka events
   */
  async start(): Promise<void> {
    this.isRunning = true;
    // In production, this would create a KafkaConsumer and subscribe to:
    // - KAFKA_TOPICS.POST_CREATED
    // - KAFKA_TOPICS.FOLLOW_CREATED
    // - KAFKA_TOPICS.FOLLOW_REMOVED
    // - KAFKA_TOPICS.FEED_INVALIDATE
    console.log(`Feed worker started, consuming from topics: ${KAFKA_TOPICS.POST_CREATED}`);
    console.log(`Consumer group: ${CONSUMER_GROUPS.FEED_SERVICE}`);
  }

  /**
   * Handle post.created events
   */
  async handlePostCreated(event: {
    postId: string;
    authorId: string;
    followerIds: string[];
  }): Promise<void> {
    await this.feedService.fanOutOnWrite(event.authorId, event.postId, event.followerIds);
  }

  /**
   * Handle feed.invalidate events
   */
  async handleFeedInvalidate(event: { userId: string }): Promise<void> {
    await this.feedService.invalidateFeed(event.userId);
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    console.log('Feed worker stopped');
  }

  getIsRunning(): boolean {
    return this.isRunning;
  }
}
