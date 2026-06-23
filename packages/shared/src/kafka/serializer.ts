import { z } from 'zod';
import { LoggerService } from '../logger';

/**
 * Base event envelope schema
 */
export const EventEnvelopeSchema = z.object({
  eventId: z.string().uuid(),
  eventType: z.string(),
  timestamp: z.string().datetime(),
  version: z.number().int().positive().default(1),
  source: z.string(),
  correlationId: z.string().optional(),
  payload: z.record(z.unknown()),
});

export type EventEnvelope = z.infer<typeof EventEnvelopeSchema>;

/**
 * Event serializer/deserializer with schema validation (Zod-based)
 */
export class EventSerializer {
  private readonly logger: LoggerService;
  private readonly schemas: Map<string, z.ZodSchema> = new Map();

  constructor(logger?: LoggerService) {
    this.logger = logger || new LoggerService({ serviceName: 'event-serializer' });
  }

  /**
   * Register a schema for an event type
   */
  registerSchema(eventType: string, schema: z.ZodSchema): void {
    this.schemas.set(eventType, schema);
    this.logger.debug('Schema registered', { eventType });
  }

  /**
   * Serialize an event to a Buffer for Kafka
   */
  serialize(event: EventEnvelope): Buffer {
    // Validate envelope structure
    const validated = EventEnvelopeSchema.parse(event);

    // Validate payload against registered schema if available
    const payloadSchema = this.schemas.get(event.eventType);
    if (payloadSchema) {
      payloadSchema.parse(event.payload);
    }

    return Buffer.from(JSON.stringify(validated), 'utf-8');
  }

  /**
   * Deserialize a Buffer from Kafka into an event
   */
  deserialize(buffer: Buffer): EventEnvelope {
    const raw = JSON.parse(buffer.toString('utf-8'));
    const event = EventEnvelopeSchema.parse(raw);

    // Validate payload against registered schema if available
    const payloadSchema = this.schemas.get(event.eventType);
    if (payloadSchema) {
      payloadSchema.parse(event.payload);
    }

    return event;
  }

  /**
   * Create a new event envelope
   */
  static createEvent(
    eventType: string,
    payload: Record<string, unknown>,
    source: string,
    correlationId?: string
  ): EventEnvelope {
    return {
      eventId: crypto.randomUUID(),
      eventType,
      timestamp: new Date().toISOString(),
      version: 1,
      source,
      correlationId,
      payload,
    };
  }
}
