/**
 * Kafka topic constants for all event types in the system
 */
export const KAFKA_TOPICS = {
  // User events
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',

  // Follow events
  FOLLOW_CREATED: 'follow.created',
  FOLLOW_REMOVED: 'follow.removed',
  FOLLOW_REQUEST_CREATED: 'follow.request.created',
  FOLLOW_REQUEST_ACCEPTED: 'follow.request.accepted',

  // Post events
  POST_CREATED: 'post.created',
  POST_DELETED: 'post.deleted',
  POST_LIKED: 'post.liked',
  POST_UNLIKED: 'post.unliked',
  POST_COMMENTED: 'post.commented',

  // Message events
  MESSAGE_SENT: 'message.sent',
  MESSAGE_DELIVERED: 'message.delivered',
  MESSAGE_READ: 'message.read',

  // Reel events
  REEL_CREATED: 'reel.created',
  REEL_VIEWED: 'reel.viewed',
  REEL_LIKED: 'reel.liked',
  REEL_SHARED: 'reel.shared',

  // Story events
  STORY_CREATED: 'story.created',
  STORY_VIEWED: 'story.viewed',
  STORY_EXPIRED: 'story.expired',

  // Notification events
  NOTIFICATION_CREATED: 'notification.created',
  NOTIFICATION_READ: 'notification.read',

  // Media events
  MEDIA_UPLOADED: 'media.uploaded',
  MEDIA_PROCESSED: 'media.processed',
  MEDIA_FAILED: 'media.failed',

  // Search/indexing events
  SEARCH_INDEX_USER: 'search.index.user',
  SEARCH_INDEX_POST: 'search.index.post',
  SEARCH_INDEX_HASHTAG: 'search.index.hashtag',

  // Feed events
  FEED_UPDATE: 'feed.update',
  FEED_INVALIDATE: 'feed.invalidate',

  // Dead letter queue
  DLQ: 'dlq',
} as const;

export type KafkaTopic = typeof KAFKA_TOPICS[keyof typeof KAFKA_TOPICS];

/**
 * Consumer group IDs for each service
 */
export const CONSUMER_GROUPS = {
  FEED_SERVICE: 'feed-service-group',
  NOTIFICATION_SERVICE: 'notification-service-group',
  SEARCH_SERVICE: 'search-service-group',
  ANALYTICS_SERVICE: 'analytics-service-group',
  MEDIA_PIPELINE: 'media-pipeline-group',
  MESSAGING_SERVICE: 'messaging-service-group',
} as const;
