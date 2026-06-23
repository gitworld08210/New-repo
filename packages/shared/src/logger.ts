import { randomUUID } from 'crypto';
import pino, { Logger, LoggerOptions } from 'pino';

/**
 * Generate a unique correlation ID for request tracing
 */
export function generateCorrelationId(): string {
  return `req_${randomUUID()}`;
}

/**
 * Service name for logging
 */
export interface LoggerOptions {
  serviceName?: string;
  logger?: Logger;
}

/**
 * Pino-based structured logger with correlation ID and service name support
 */
export class LoggerService {
  private logger: Logger;
  private serviceName: string;

  constructor(options?: LoggerOptions) {
    this.serviceName = options?.serviceName ?? 'unknown';
    const baseLogger = options?.logger;
    
    if (baseLogger) {
      this.logger = baseLogger;
    } else {
      const pinoOptions: LoggerOptions = {
        level: process.env.LOG_LEVEL ?? 'info',
        formatters: {
          level: (label) => {
            return { level: label };
          },
          bindings: () => {
            return { service: this.serviceName };
          },
        },
        timestamp: () => `,"time":"${new Date().toISOString()}"`,
      };
      
      this.logger = pino(pinoOptions);
    }
  }

  /**
   * Create a child logger with additional context
   */
  child(context: Record<string, unknown>): LoggerService {
    const child = this.logger.child(context);
    return new LoggerService({ serviceName: this.serviceName, logger: child });
  }

  /**
   * Log an info message
   */
  info(message: string, context?: Record<string, unknown>): void {
    this.logger.info({ ...context, message }, message);
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: Record<string, unknown>): void {
    this.logger.warn({ ...context, message }, message);
  }

  /**
   * Log an error message
   */
  error(message: string, context?: Record<string, unknown>): void {
    this.logger.error({ ...context, message }, message);
  }

  /**
   * Log a debug message
   */
  debug(message: string, context?: Record<string, unknown>): void {
    this.logger.debug({ ...context, message }, message);
  }

  /**
   * Log with a correlation ID
   */
  withCorrelationId(correlationId: string): LoggerService {
    return this.child({ correlationId });
  }

  /**
   * Get the raw pino logger instance
   */
  getPinoLogger(): Logger {
    return this.logger;
  }
}

/**
 * Default logger instance
 */
export const logger = new LoggerService();

/**
 * Request logging middleware helper
 * Usage: logger.logRequest(req, res, next)
 */
export function createRequestLogger() {
  return (req: any, res: any, next: () => void): void => {
    const correlationId = req.headers['x-correlation-id'] || generateCorrelationId();
    
    // Add correlation ID to response headers
    res.setHeader('X-Correlation-ID', correlationId);
    
    // Log request
    logger
      .withCorrelationId(correlationId)
      .info(`Request: ${req.method} ${req.path}`, {
        method: req.method,
        path: req.path,
        query: req.query,
        headers: req.headers,
        body: req.body,
      });
    
    // Log response
    res.on('finish', () => {
      logger
        .withCorrelationId(correlationId)
        .info(`Response: ${res.statusCode}`, {
          statusCode: res.statusCode,
          size: res.get('content-length'),
          duration: Date.now() - (req.startTime || Date.now()),
        });
    });
    
    req.startTime = Date.now();
    next();
  };
}
