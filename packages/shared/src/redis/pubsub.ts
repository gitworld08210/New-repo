import Redis from 'ioredis';
import { RedisClient } from './client';
import { LoggerService } from '../logger';

export type MessageHandler = (channel: string, message: string) => void;
export type PatternHandler = (pattern: string, channel: string, message: string) => void;

/**
 * Redis Pub/Sub wrapper with separate subscriber connection.
 * Provides publish/subscribe/psubscribe functionality for real-time messaging.
 */
export class RedisPubSub {
  private readonly publisher: RedisClient;
  private readonly subscriber: Redis;
  private readonly logger: LoggerService;
  private readonly handlers: Map<string, MessageHandler[]> = new Map();
  private readonly patternHandlers: Map<string, PatternHandler[]> = new Map();

  constructor(publisherClient: RedisClient, subscriberUrl: string, logger?: LoggerService) {
    this.publisher = publisherClient;
    this.logger = logger || new LoggerService({ serviceName: 'redis-pubsub' });

    // Create a separate connection for subscribing (Redis requirement)
    this.subscriber = new Redis(subscriberUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
    });

    this.setupSubscriberEvents();
  }

  private setupSubscriberEvents(): void {
    this.subscriber.on('message', (channel: string, message: string) => {
      const channelHandlers = this.handlers.get(channel);
      if (channelHandlers) {
        for (const handler of channelHandlers) {
          try {
            handler(channel, message);
          } catch (error: any) {
            this.logger.error('Message handler error', { channel, error: error.message });
          }
        }
      }
    });

    this.subscriber.on('pmessage', (pattern: string, channel: string, message: string) => {
      const patternHdlrs = this.patternHandlers.get(pattern);
      if (patternHdlrs) {
        for (const handler of patternHdlrs) {
          try {
            handler(pattern, channel, message);
          } catch (error: any) {
            this.logger.error('Pattern handler error', { pattern, channel, error: error.message });
          }
        }
      }
    });

    this.subscriber.on('error', (error: Error) => {
      this.logger.error('Subscriber error', { error: error.message });
    });
  }

  async connect(): Promise<void> {
    await this.subscriber.connect();
  }

  /**
   * Publish a message to a channel
   */
  async publish(channel: string, message: string): Promise<number> {
    const client = this.publisher.getClient();
    const result = await (client as Redis).publish(channel, message);
    this.logger.debug('Message published', { channel });
    return result;
  }

  /**
   * Subscribe to a channel
   */
  async subscribe(channel: string, handler: MessageHandler): Promise<void> {
    if (!this.handlers.has(channel)) {
      this.handlers.set(channel, []);
      await this.subscriber.subscribe(channel);
    }
    this.handlers.get(channel)!.push(handler);
    this.logger.debug('Subscribed to channel', { channel });
  }

  /**
   * Unsubscribe from a channel
   */
  async unsubscribe(channel: string): Promise<void> {
    this.handlers.delete(channel);
    await this.subscriber.unsubscribe(channel);
    this.logger.debug('Unsubscribed from channel', { channel });
  }

  /**
   * Subscribe to a pattern
   */
  async psubscribe(pattern: string, handler: PatternHandler): Promise<void> {
    if (!this.patternHandlers.has(pattern)) {
      this.patternHandlers.set(pattern, []);
      await this.subscriber.psubscribe(pattern);
    }
    this.patternHandlers.get(pattern)!.push(handler);
    this.logger.debug('Pattern subscribed', { pattern });
  }

  /**
   * Unsubscribe from a pattern
   */
  async punsubscribe(pattern: string): Promise<void> {
    this.patternHandlers.delete(pattern);
    await this.subscriber.punsubscribe(pattern);
    this.logger.debug('Pattern unsubscribed', { pattern });
  }

  async disconnect(): Promise<void> {
    await this.subscriber.quit();
    this.logger.info('PubSub subscriber disconnected');
  }
}
