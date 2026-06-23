import { Kafka, Consumer, EachMessagePayload, ConsumerConfig } from 'kafkajs';
import { LoggerService } from '../logger';
import { SystemError, SystemErrorCodes } from '../errors';
import { EventSerializer, EventEnvelope } from './serializer';

/**
 * Kafka consumer configuration
 */
export interface KafkaConsumerConfig {
  brokers: string[];
  clientId: string;
  groupId: string;
  topics: string[];
  fromBeginning?: boolean;
  maxRetries?: number;
  retryBackoffMs?: number;
  sessionTimeout?: number;
  heartbeatInterval?: number;
}

export type EventHandler = (event: EventEnvelope, metadata: EventMetadata) => Promise<void>;

export interface EventMetadata {
  topic: string;
  partition: number;
  offset: string;
  timestamp: string;
}

/**
 * Kafka consumer with consumer groups, offset management, retry with exponential backoff
 */
export class KafkaConsumer {
  private kafka: Kafka;
  private consumer: Consumer;
  private readonly config: KafkaConsumerConfig;
  private readonly logger: LoggerService;
  private readonly serializer: EventSerializer;
  private readonly handlers: Map<string, EventHandler[]> = new Map();
  private isRunning = false;

  constructor(config: KafkaConsumerConfig, logger?: LoggerService) {
    this.config = {
      fromBeginning: false,
      maxRetries: 3,
      retryBackoffMs: 1000,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
      ...config,
    };
    this.logger = logger || new LoggerService({ serviceName: 'kafka-consumer' });
    this.serializer = new EventSerializer(this.logger);

    this.kafka = new Kafka({
      clientId: this.config.clientId,
      brokers: this.config.brokers,
    });

    const consumerConfig: ConsumerConfig = {
      groupId: this.config.groupId,
      sessionTimeout: this.config.sessionTimeout,
      heartbeatInterval: this.config.heartbeatInterval,
      maxWaitTimeInMs: 5000,
    };

    this.consumer = this.kafka.consumer(consumerConfig);
  }

  /**
   * Register a handler for an event type
   */
  on(eventType: string, handler: EventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
  }

  /**
   * Register a handler for all events on specified topics
   */
  onAny(handler: EventHandler): void {
    this.on('*', handler);
  }

  async connect(): Promise<void> {
    try {
      await this.consumer.connect();
      this.logger.info('Kafka consumer connected', { groupId: this.config.groupId });
    } catch (error: any) {
      this.logger.error('Kafka consumer connection failed', { error: error.message });
      throw new SystemError(SystemErrorCodes.QUEUE_ERROR, `Kafka consumer connect failed: ${error.message}`);
    }
  }

  async start(): Promise<void> {
    try {
      // Subscribe to topics
      for (const topic of this.config.topics) {
        await this.consumer.subscribe({ topic, fromBeginning: this.config.fromBeginning });
      }

      // Start consuming
      await this.consumer.run({
        eachMessage: async (payload: EachMessagePayload) => {
          await this.handleMessage(payload);
        },
      });

      this.isRunning = true;
      this.logger.info('Kafka consumer started', { topics: this.config.topics });
    } catch (error: any) {
      this.logger.error('Kafka consumer start failed', { error: error.message });
      throw new SystemError(SystemErrorCodes.QUEUE_ERROR, `Kafka consumer start failed: ${error.message}`);
    }
  }

  private async handleMessage(payload: EachMessagePayload): Promise<void> {
    const { topic, partition, message } = payload;

    if (!message.value) {
      this.logger.warn('Received null message', { topic, partition });
      return;
    }

    let retries = 0;

    while (retries <= this.config.maxRetries!) {
      try {
        const event = this.serializer.deserialize(message.value);
        const metadata: EventMetadata = {
          topic,
          partition,
          offset: message.offset,
          timestamp: message.timestamp,
        };

        // Dispatch to specific handlers
        const handlers = this.handlers.get(event.eventType) || [];
        const wildcardHandlers = this.handlers.get('*') || [];
        const allHandlers = [...handlers, ...wildcardHandlers];

        for (const handler of allHandlers) {
          await handler(event, metadata);
        }

        return; // Success
      } catch (error: any) {
        retries++;
        if (retries > this.config.maxRetries!) {
          this.logger.error('Message processing failed after retries', {
            topic,
            partition,
            offset: message.offset,
            error: error.message,
            retries,
          });
          return; // Give up after max retries
        }

        // Exponential backoff
        const backoff = this.config.retryBackoffMs! * Math.pow(2, retries - 1);
        this.logger.warn('Retrying message processing', { topic, retries, backoffMs: backoff });
        await new Promise((resolve) => setTimeout(resolve, backoff));
      }
    }
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    await this.consumer.stop();
    this.logger.info('Kafka consumer stopped');
  }

  async disconnect(): Promise<void> {
    await this.consumer.disconnect();
    this.isRunning = false;
    this.logger.info('Kafka consumer disconnected');
  }

  getIsRunning(): boolean {
    return this.isRunning;
  }
}
