import { Kafka, Producer, ProducerConfig, CompressionTypes, Message } from 'kafkajs';
import { LoggerService } from '../logger';
import { SystemError, SystemErrorCodes } from '../errors';
import { KAFKA_TOPICS } from './topics';
import { EventSerializer, EventEnvelope } from './serializer';

/**
 * Kafka producer configuration
 */
export interface KafkaProducerConfig {
  brokers: string[];
  clientId: string;
  retry?: {
    maxRetries?: number;
    initialRetryTime?: number;
    factor?: number;
  };
  batchSize?: number;
  lingerMs?: number;
}

/**
 * Kafka producer with idempotent mode, batching, compression, retries, and DLQ routing
 */
export class KafkaProducer {
  private kafka: Kafka;
  private producer: Producer;
  private readonly config: KafkaProducerConfig;
  private readonly logger: LoggerService;
  private readonly serializer: EventSerializer;
  private isConnected = false;

  constructor(config: KafkaProducerConfig, logger?: LoggerService) {
    this.config = {
      retry: { maxRetries: 5, initialRetryTime: 300, factor: 2 },
      batchSize: 16384,
      lingerMs: 5,
      ...config,
    };
    this.logger = logger || new LoggerService({ serviceName: 'kafka-producer' });
    this.serializer = new EventSerializer(this.logger);

    this.kafka = new Kafka({
      clientId: this.config.clientId,
      brokers: this.config.brokers,
      retry: {
        retries: this.config.retry!.maxRetries!,
        initialRetryTime: this.config.retry!.initialRetryTime!,
        factor: this.config.retry!.factor!,
      },
    });

    const producerConfig: ProducerConfig = {
      idempotent: true,
      maxInFlightRequests: 5,
      transactionTimeout: 30000,
    };

    this.producer = this.kafka.producer(producerConfig);
  }

  async connect(): Promise<void> {
    try {
      await this.producer.connect();
      this.isConnected = true;
      this.logger.info('Kafka producer connected');
    } catch (error: any) {
      this.logger.error('Kafka producer connection failed', { error: error.message });
      throw new SystemError(SystemErrorCodes.QUEUE_ERROR, `Kafka connect failed: ${error.message}`);
    }
  }

  /**
   * Send a single event to a topic
   */
  async send(topic: string, event: EventEnvelope, key?: string): Promise<void> {
    try {
      const value = this.serializer.serialize(event);
      await this.producer.send({
        topic,
        compression: CompressionTypes.Snappy,
        messages: [{ key: key || event.eventId, value }],
      });
      this.logger.debug('Event sent', { topic, eventType: event.eventType, eventId: event.eventId });
    } catch (error: any) {
      this.logger.error('Failed to send event', { topic, error: error.message });
      // Route to DLQ
      await this.sendToDLQ(topic, event, error.message);
      throw new SystemError(SystemErrorCodes.QUEUE_ERROR, `Kafka send failed: ${error.message}`);
    }
  }

  /**
   * Send a batch of events to a topic
   */
  async sendBatch(topic: string, events: EventEnvelope[]): Promise<void> {
    try {
      const messages: Message[] = events.map((event) => ({
        key: event.eventId,
        value: this.serializer.serialize(event),
      }));

      await this.producer.send({
        topic,
        compression: CompressionTypes.Snappy,
        messages,
      });
      this.logger.debug('Batch sent', { topic, count: events.length });
    } catch (error: any) {
      this.logger.error('Failed to send batch', { topic, error: error.message });
      throw new SystemError(SystemErrorCodes.QUEUE_ERROR, `Kafka batch send failed: ${error.message}`);
    }
  }

  /**
   * Route failed messages to Dead Letter Queue
   */
  private async sendToDLQ(originalTopic: string, event: EventEnvelope, errorMessage: string): Promise<void> {
    try {
      const dlqEvent: EventEnvelope = {
        ...event,
        payload: {
          ...event.payload,
          _dlq_original_topic: originalTopic,
          _dlq_error: errorMessage,
          _dlq_timestamp: new Date().toISOString(),
        },
      };

      const value = this.serializer.serialize(dlqEvent);
      await this.producer.send({
        topic: KAFKA_TOPICS.DLQ,
        messages: [{ key: event.eventId, value }],
      });
      this.logger.warn('Event routed to DLQ', { originalTopic, eventId: event.eventId });
    } catch (dlqError: any) {
      this.logger.error('Failed to route to DLQ', { error: dlqError.message });
    }
  }

  async disconnect(): Promise<void> {
    await this.producer.disconnect();
    this.isConnected = false;
    this.logger.info('Kafka producer disconnected');
  }

  getIsConnected(): boolean {
    return this.isConnected;
  }
}
