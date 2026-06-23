/**
 * Canonical list of microservices in the platform. Used by the API Gateway
 * for routing, by structured logging for the `service` field, and by tests.
 */
export const SERVICE_NAMES = [
  'api-gateway',
  'websocket-gateway',
  'auth-service',
  'user-service',
  'follower-service',
  'content-service',
  'feed-service',
  'messaging-service',
  'reels-service',
  'stories-service',
  'notification-service',
  'search-service',
  'moderation-service',
  'analytics-service',
  'media-pipeline',
] as const;

export type ServiceName = (typeof SERVICE_NAMES)[number];

/** Default cursor-based pagination page size (design default: 50). */
export const DEFAULT_PAGE_SIZE = 50;

/** Hard upper bound on a single page of results. */
export const MAX_PAGE_SIZE = 100;
